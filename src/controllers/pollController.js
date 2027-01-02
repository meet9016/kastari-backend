const mongoose = require('mongoose');
const MemberPoll = require('../models/memberPollModel');
const { apiResponse, fullName } = require('../utils/apiResponse');
const { escapeRegExp } = require('../utils/adminHelpers');

const currentAdminId = (req) => String(req.user?._id || req.user?.id || '');
const currentAdminName = (req) => req.user?.name || fullName(req.user) || 'Admin';

const deactivateExpiredPolls = async () => {
  try {
    await MemberPoll.updateMany(
      { status: 1, end_at: { $ne: null, $lte: new Date() } },
      { $set: { status: 0 } }
    );
  } catch (_) {}
};

const parseDateTimeField = (raw, label = 'date & time') => {
  if (raw === undefined) return { provided: false, value: null };
  if (raw === null || String(raw).trim() === '') return { provided: true, value: null };
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return { provided: true, error: `Please enter a valid ${label}.` };
  return { provided: true, value: parsed };
};

const formatPoll = (p = {}) => {
  const options = Array.isArray(p.options) ? p.options : [];
  const totalVotes = options.reduce((sum, o) => sum + (Array.isArray(o.votes) ? o.votes.length : 0), 0);
  const now = Date.now();
  const startAt = p.start_at ? new Date(p.start_at) : null;
  const validStart = startAt && !isNaN(startAt.getTime()) ? startAt : null;
  const endAt = p.end_at ? new Date(p.end_at) : null;
  const validEnd = endAt && !isNaN(endAt.getTime()) ? endAt : null;

  const isExpired = Boolean(validEnd && validEnd.getTime() <= now);
  const effectiveStatus = isExpired ? 0 : Number(p.status ?? 1);
  const isScheduled = Boolean(effectiveStatus === 1 && validStart && validStart.getTime() > now);
  const scheduleState = isExpired
    ? 'ended'
    : effectiveStatus === 0
      ? 'inactive'
      : isScheduled
        ? 'scheduled'
        : 'live';

  return {
    id: String(p._id || p.id || ''),
    question: p.question || '',
    description: p.description || '',
    status: effectiveStatus,
    start_at: validStart ? validStart.toISOString() : null,
    end_at: validEnd ? validEnd.toISOString() : null,
    is_scheduled: isScheduled,
    is_expired: isExpired,
    schedule_state: scheduleState,
    created_by_name: p.created_by_name || 'Admin',
    total_votes: totalVotes,
    options: options.map((o) => {
      const votesCount = Array.isArray(o.votes) ? o.votes.length : 0;
      return {
        id: String(o._id || ''),
        text: o.text || '',
        votes_count: votesCount,
        percentage: totalVotes > 0 ? Math.round((votesCount / totalVotes) * 100) : 0
      };
    }),
    createdAt: p.createdAt || null,
    updatedAt: p.updatedAt || null
  };
};

const normalizeOptionsInput = (raw) => {
  let list = raw;
  if (typeof list === 'string' && list.trim()) {
    try {
      list = JSON.parse(list);
    } catch (_) {
      list = list.split(',').map((s) => s.trim());
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => (typeof item === 'string' ? { text: item.trim() } : { id: item?.id, text: String(item?.text || '').trim() }))
    .filter((item) => item.text.length > 0);
};

const validateOptions = (options) => {
  if (options.length < 2) return 'Please provide at least 2 options.';
  if (options.length > 10) return 'You can add up to 10 options.';
  const seen = new Set();
  for (const opt of options) {
    const key = opt.text.toLowerCase();
    if (seen.has(key)) return 'Poll options must be unique.';
    seen.add(key);
  }
  return '';
};

const getPolls = async (req, res) => {
  try {
    await deactivateExpiredPolls();
    const { search, status } = req.query;
    const query = {};
    if (status === '0' || status === '1') query.status = Number(status);
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegExp(String(search).trim()), 'i');
      query.$or = [
        { question: regex },
        { description: regex },
        { created_by_name: regex }
      ];
    }

    const [items, allForSummary] = await Promise.all([
      MemberPoll.find(query).sort({ createdAt: -1, _id: -1 }).lean(),
      MemberPoll.find({}).select('status start_at end_at options').lean()
    ]);

    const now = Date.now();
    const summary = allForSummary.reduce(
      (acc, p) => {
        acc.total += 1;
        const expired = Boolean(p.end_at && new Date(p.end_at).getTime() <= now);
        const isActive = !expired && Number(p.status ?? 1) === 1;
        const isScheduled = isActive && Boolean(p.start_at && new Date(p.start_at).getTime() > now);
        if (isScheduled) acc.scheduled += 1;
        else if (isActive) acc.active += 1;
        else acc.inactive += 1;
        acc.total_votes += (p.options || []).reduce((s, o) => s + (Array.isArray(o.votes) ? o.votes.length : 0), 0);
        return acc;
      },
      { total: 0, active: 0, scheduled: 0, inactive: 0, total_votes: 0 }
    );

    let formatted = items.map(formatPoll);
    if (status === 'live' || status === 'scheduled' || status === 'ended' || status === 'inactive') {
      formatted = formatted.filter((p) => p.schedule_state === status);
    }

    return apiResponse(res, 200, 'Polls fetched successfully', {
      items: formatted,
      summary
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching polls', { error: error.message });
  }
};

const createPoll = async (req, res) => {
  try {
    const question = String(req.body.question || '').trim();
    const description = String(req.body.description || '').trim();
    const status = req.body.status !== undefined ? (Number(req.body.status) === 0 ? 0 : 1) : 1;
    const optionsInput = normalizeOptionsInput(req.body.options);
    const startParsed = parseDateTimeField(req.body.start_at, 'Start Date & Time');
    const endParsed = parseDateTimeField(req.body.end_at, 'End Poll Date & Time');

    if (!question) return apiResponse(res, 400, 'Poll question is required.');
    if (question.length < 5) return apiResponse(res, 400, 'Question must be at least 5 characters.');
    const optErr = validateOptions(optionsInput);
    if (optErr) return apiResponse(res, 400, optErr);
    if (startParsed.error) return apiResponse(res, 400, startParsed.error);
    if (endParsed.error) return apiResponse(res, 400, endParsed.error);
    if (endParsed.value && endParsed.value.getTime() <= Date.now()) {
      return apiResponse(res, 400, 'End Poll date & time must be in the future.');
    }
    if (startParsed.value && endParsed.value && endParsed.value.getTime() <= startParsed.value.getTime()) {
      return apiResponse(res, 400, 'End Poll date & time must be after Start Date & Time.');
    }

    const doc = await MemberPoll.create({
      question,
      description,
      options: optionsInput.map((o) => ({ text: o.text, votes: [] })),
      created_by_id: mongoose.isValidObjectId(currentAdminId(req)) ? currentAdminId(req) : null,
      created_by_name: currentAdminName(req),
      start_at: startParsed.value || null,
      end_at: endParsed.value || null,
      status
    });

    return apiResponse(res, 201, 'Poll created successfully!', formatPoll(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error creating poll', { error: error.message });
  }
};

const updatePoll = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid poll ID.');

    const poll = await MemberPoll.findById(id);
    if (!poll) return apiResponse(res, 404, 'Poll not found.');

    if (req.body.question !== undefined) {
      const q = String(req.body.question || '').trim();
      if (!q || q.length < 5) return apiResponse(res, 400, 'Question must be at least 5 characters.');
      poll.question = q;
    }

    if (req.body.description !== undefined) {
      poll.description = String(req.body.description || '').trim();
    }

    if (req.body.start_at !== undefined) {
      const startParsed = parseDateTimeField(req.body.start_at, 'Start Date & Time');
      if (startParsed.error) return apiResponse(res, 400, startParsed.error);
      poll.start_at = startParsed.value;
    }

    if (req.body.end_at !== undefined) {
      const endParsed = parseDateTimeField(req.body.end_at, 'End Poll Date & Time');
      if (endParsed.error) return apiResponse(res, 400, endParsed.error);
      if (endParsed.value && Number(req.body.status ?? poll.status ?? 1) === 1 && endParsed.value.getTime() <= Date.now()) {
        return apiResponse(res, 400, 'End Poll date & time must be in the future for an active poll.');
      }
      poll.end_at = endParsed.value;
    }

    if (poll.start_at && poll.end_at && new Date(poll.end_at).getTime() <= new Date(poll.start_at).getTime()) {
      return apiResponse(res, 400, 'End Poll date & time must be after Start Date & Time.');
    }

    if (req.body.status !== undefined) {
      const nextStatus = Number(req.body.status) === 0 ? 0 : 1;
      if (nextStatus === 1 && poll.end_at && new Date(poll.end_at).getTime() <= Date.now()) {
        return apiResponse(res, 400, 'This poll has already ended. Please update the End Date & Time to reactivate it.');
      }
      poll.status = nextStatus;
    }

    if (req.body.options !== undefined) {
      const optionsInput = normalizeOptionsInput(req.body.options);
      const optErr = validateOptions(optionsInput);
      if (optErr) return apiResponse(res, 400, optErr);

      const existingById = new Map((poll.options || []).map((o) => [String(o._id), o]));
      const existingByText = new Map((poll.options || []).map((o) => [String(o.text || '').toLowerCase(), o]));

      poll.options = optionsInput.map((opt) => {
        const matched = (opt.id && existingById.get(String(opt.id))) || existingByText.get(opt.text.toLowerCase());
        return matched
          ? { _id: matched._id, text: opt.text, votes: Array.isArray(matched.votes) ? matched.votes : [] }
          : { text: opt.text, votes: [] };
      });
    }

    await poll.save();
    return apiResponse(res, 200, 'Poll updated successfully!', formatPoll(poll.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error updating poll', { error: error.message });
  }
};

const togglePollStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid poll ID.');

    const poll = await MemberPoll.findById(id);
    if (!poll) return apiResponse(res, 404, 'Poll not found.');

    const nextStatus = req.body.status !== undefined ? (Number(req.body.status) === 0 ? 0 : 1) : (Number(poll.status ?? 1) === 1 ? 0 : 1);
    if (nextStatus === 1 && poll.end_at && new Date(poll.end_at).getTime() <= Date.now()) {
      return apiResponse(res, 400, 'This poll has already ended. Please update the End Date & Time to reactivate it.');
    }
    poll.status = nextStatus;
    await poll.save();
    return apiResponse(
      res,
      200,
      poll.status === 1 ? 'Poll activated!' : 'Poll deactivated!',
      formatPoll(poll.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error updating poll status', { error: error.message });
  }
};

const deletePoll = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid poll ID.');

    const deleted = await MemberPoll.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Poll not found.');

    return apiResponse(res, 200, 'Poll deleted successfully!');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting poll', { error: error.message });
  }
};

module.exports = {
  deactivateExpiredPolls,
  getPolls,
  createPoll,
  updatePoll,
  togglePollStatus,
  deletePoll
};
