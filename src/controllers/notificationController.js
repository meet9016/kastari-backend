const mongoose = require('mongoose');
const Notification = require('../models/notificationModel');
const User = require('../models/userModels');
const { apiResponse, fullName } = require('../utils/apiResponse');
const { buildPagedQuery, buildSearchClause } = require('../utils/moduleHelpers');

const formatNotification = (n = {}) => ({
  id: String(n._id || n.id || ''),
  title: n.title || '',
  message: n.message || '',
  category: n.category || 'General',
  audience: n.audience || 'all_members',
  target_user_id: n.target_user_id ? String(n.target_user_id) : '',
  target_user_name: n.target_user_name || '',
  channel: n.channel || 'in_app',
  delivery_status: n.delivery_status || 'sent',
  recipient_count: Number(n.recipient_count ?? 0),
  scheduled_at: n.scheduled_at || null,
  sent_at: n.sent_at || null,
  created_by_name: n.created_by_name || '',
  createdAt: n.createdAt || null
});

const countAudience = async (audience, targetUserId) => {
  if (audience === 'specific_member') return targetUserId ? 1 : 0;
  if (audience === 'approved_members') return User.countDocuments({ registration_status: 'approved', status: 1 });
  if (audience === 'committee_members') return User.countDocuments({ is_committee: true, status: 1 });
  return User.countDocuments({ status: 1 });
};

const getNotifications = async (req, res) => {
  try {
    const { search, category, audience, delivery_status, page, limit } = req.query;
    const clauses = [];
    const searchClause = buildSearchClause(search, ['title', 'message', 'category', 'created_by_name']);
    if (searchClause) clauses.push(searchClause);
    if (category) clauses.push({ category: String(category) });
    if (audience) clauses.push({ audience: String(audience) });
    if (delivery_status) clauses.push({ delivery_status: String(delivery_status) });

    const [{ items, pagination }, total, sent, draft, scheduled] = await Promise.all([
      buildPagedQuery(Notification, { clauses, page, limit: limit || 15, sort: { createdAt: -1, _id: -1 } }),
      Notification.countDocuments(),
      Notification.countDocuments({ delivery_status: 'sent' }),
      Notification.countDocuments({ delivery_status: 'draft' }),
      Notification.countDocuments({ delivery_status: 'scheduled' })
    ]);

    return apiResponse(res, 200, 'Notifications fetched successfully', {
      items: items.map(formatNotification),
      summary: { total, sent, draft, scheduled }
    }, pagination);
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching notifications', { error: error.message });
  }
};

const sendNotification = async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    if (!title) return apiResponse(res, 400, 'Notification title is required');
    if (!message) return apiResponse(res, 400, 'Notification message is required');

    const audience = ['all_members', 'approved_members', 'committee_members', 'specific_member'].includes(body.audience)
      ? body.audience
      : 'all_members';
    const delivery_status = ['draft', 'sent', 'scheduled'].includes(body.delivery_status)
      ? body.delivery_status
      : 'sent';

    let targetUserId = null;
    let targetUserName = '';
    if (audience === 'specific_member' && body.target_user_id && mongoose.isValidObjectId(body.target_user_id)) {
      const targetUser = await User.findById(body.target_user_id).select('first_name middle_name last_name').lean();
      if (targetUser) {
        targetUserId = targetUser._id;
        targetUserName = fullName(targetUser);
      }
    }

    const recipientCount = await countAudience(audience, targetUserId);

    const doc = new Notification({
      title,
      message,
      category: String(body.category || 'General').trim(),
      audience,
      target_user_id: targetUserId,
      target_user_name: targetUserName,
      channel: ['in_app', 'push', 'sms', 'email', 'all'].includes(body.channel) ? body.channel : 'in_app',
      delivery_status,
      recipient_count: recipientCount,
      scheduled_at: delivery_status === 'scheduled' && body.scheduled_at ? new Date(body.scheduled_at) : null,
      sent_at: delivery_status === 'sent' ? new Date() : null,
      created_by_name: req.user?.name || fullName(req.user) || 'Admin'
    });

    await doc.save();
    return apiResponse(
      res,
      201,
      delivery_status === 'sent'
        ? `Notification sent to ${recipientCount} recipient(s)!`
        : delivery_status === 'scheduled'
          ? 'Notification scheduled successfully'
          : 'Notification saved as draft',
      formatNotification(doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error creating notification', { error: error.message });
  }
};

const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid notification ID');
    const deleted = await Notification.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Notification not found');
    return apiResponse(res, 200, 'Notification deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting notification', { error: error.message });
  }
};

module.exports = { getNotifications, sendNotification, deleteNotification };
