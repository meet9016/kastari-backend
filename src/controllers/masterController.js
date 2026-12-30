const mongoose = require('mongoose');
const Country = require('../models/countryModel');
const State = require('../models/stateModel');
const City = require('../models/cityModel');
const { apiResponse } = require('../utils/apiResponse');
const { escapeRegExp } = require('../utils/moduleHelpers');

const isActiveStatus = (val) => val === undefined || val === null || Number(val) === 1;

const buildStatusClause = (statusParam) => {
  if (statusParam === undefined || statusParam === '') return null;
  const num = Number(statusParam);
  if (num === 1) {
    return { $or: [{ status: 1 }, { status: '1' }, { status: { $exists: false } }, { status: null }] };
  }
  return { $or: [{ status: 0 }, { status: '0' }] };
};

const combineClauses = (clauses = []) => {
  const valid = clauses.filter((c) => c && Object.keys(c).length > 0);
  if (valid.length === 0) return {};
  if (valid.length === 1) return valid[0];
  return { $and: valid };
};

const formatCountry = (c = {}) => ({
  id: String(c._id || c.id || ''),
  name: c.name || c.country || '',
  status: isActiveStatus(c.status) ? 1 : 0,
  createdAt: c.createdAt || null
});

const formatState = (s = {}, countryMap = new Map()) => {
  const cid = String(s.country_id || '');
  return {
    id: String(s._id || s.id || ''),
    country_id: cid,
    country_name: countryMap.get(cid) || '',
    name: s.name || s.state || '',
    status: isActiveStatus(s.status) ? 1 : 0,
    createdAt: s.createdAt || null
  };
};

const formatCity = (c = {}, stateMap = new Map(), countryMap = new Map()) => {
  const sid = String(c.state_id || '');
  const stateObj = stateMap.get(sid);
  const cid = stateObj ? String(stateObj.country_id || '') : '';
  return {
    id: String(c._id || c.id || ''),
    state_id: sid,
    state_name: stateObj ? (stateObj.name || stateObj.state || '') : '',
    country_id: cid,
    country_name: cid ? (countryMap.get(cid) || '') : '',
    name: c.name || c.city || '',
    status: isActiveStatus(c.status) ? 1 : 0,
    createdAt: c.createdAt || null
  };
};

// ========================
// COMBINED LOCATIONS (for dropdowns across the entire app)
// ========================
const getAllLocations = async (req, res) => {
  try {
    const activeClause = buildStatusClause(req.query.status !== undefined ? req.query.status : '1');
    const query = combineClauses([activeClause]);

    const [countries, states, cities] = await Promise.all([
      Country.find(query).sort({ name: 1 }).lean(),
      State.find(query).sort({ name: 1 }).lean(),
      City.find(query).sort({ name: 1 }).lean()
    ]);

    const countryMap = new Map(countries.map((c) => [String(c._id), c.name || c.country || '']));
    const stateMap = new Map(states.map((s) => [String(s._id), s]));

    return apiResponse(res, 200, 'Locations fetched successfully', {
      countries: countries.map(formatCountry),
      states: states.map((s) => formatState(s, countryMap)),
      cities: cities.map((c) => formatCity(c, stateMap, countryMap))
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching locations', { error: error.message });
  }
};

// ========================
// COUNTRIES
// ========================
const getCountries = async (req, res) => {
  try {
    const clauses = [buildStatusClause(req.query.status)];
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegExp(String(req.query.search).trim()), 'i');
      clauses.push({ $or: [{ name: regex }, { country: regex }] });
    }
    const items = await Country.find(combineClauses(clauses)).sort({ name: 1 }).lean();
    return apiResponse(res, 200, 'Countries fetched successfully', items.map(formatCountry));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching countries', { error: error.message });
  }
};

const saveCountry = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid country ID');
    const existing = isEdit ? await Country.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'Country not found');

    const name = req.body.name !== undefined ? String(req.body.name).trim() : (existing?.name || '');
    if (!name) return apiResponse(res, 400, 'Country name is required');

    const dup = await Country.findOne({
      name: new RegExp(`^${escapeRegExp(name)}$`, 'i'),
      ...(existing ? { _id: { $ne: existing._id } } : {})
    }).lean();
    if (dup) return apiResponse(res, 400, 'Country already exists');

    const doc = existing || new Country();
    doc.name = name;
    doc.country = name;
    if (req.body.status !== undefined) doc.status = Number(req.body.status);
    else if (!isEdit) doc.status = 1;

    await doc.save();
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'Country updated successfully' : 'Country added successfully', formatCountry(doc.toObject()));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving country', { error: error.message });
  }
};

const deleteCountry = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid country ID');
    const statesCount = await State.countDocuments({ country_id: String(id) });
    if (statesCount > 0) {
      return apiResponse(res, 400, `Cannot delete country: ${statesCount} state(s) are linked to it. Delete them first.`);
    }
    const deleted = await Country.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'Country not found');
    return apiResponse(res, 200, 'Country deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting country', { error: error.message });
  }
};

// ========================
// STATES
// ========================
const getStates = async (req, res) => {
  try {
    const clauses = [buildStatusClause(req.query.status)];
    if (req.query.country_id) clauses.push({ country_id: String(req.query.country_id) });
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegExp(String(req.query.search).trim()), 'i');
      clauses.push({ $or: [{ name: regex }, { state: regex }] });
    }

    const [countries, items] = await Promise.all([
      Country.find().select('name country').lean(),
      State.find(combineClauses(clauses)).sort({ name: 1 }).lean()
    ]);
    const countryMap = new Map(countries.map((c) => [String(c._id), c.name || c.country || '']));
    return apiResponse(res, 200, 'States fetched successfully', items.map((s) => formatState(s, countryMap)));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching states', { error: error.message });
  }
};

const saveState = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid state ID');
    const existing = isEdit ? await State.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'State not found');

    const country_id = req.body.country_id !== undefined ? String(req.body.country_id).trim() : (existing?.country_id || '');
    const name = req.body.name !== undefined ? String(req.body.name).trim() : (existing?.name || '');
    if (!country_id || !mongoose.isValidObjectId(country_id)) return apiResponse(res, 400, 'Please select a valid country');
    if (!name) return apiResponse(res, 400, 'State name is required');

    const country = await Country.findById(country_id).lean();
    if (!country) return apiResponse(res, 404, 'Selected country not found');

    const dup = await State.findOne({
      country_id: String(country_id),
      name: new RegExp(`^${escapeRegExp(name)}$`, 'i'),
      ...(existing ? { _id: { $ne: existing._id } } : {})
    }).lean();
    if (dup) return apiResponse(res, 400, 'State already exists under this country');

    const doc = existing || new State();
    doc.country_id = String(country_id);
    doc.name = name;
    doc.state = name;
    if (req.body.status !== undefined) doc.status = Number(req.body.status);
    else if (!isEdit) doc.status = 1;

    await doc.save();
    const countryMap = new Map([[String(country._id), country.name || country.country || '']]);
    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'State updated successfully' : 'State added successfully', formatState(doc.toObject(), countryMap));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving state', { error: error.message });
  }
};

const deleteState = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid state ID');
    const citiesCount = await City.countDocuments({ state_id: String(id) });
    if (citiesCount > 0) {
      return apiResponse(res, 400, `Cannot delete state: ${citiesCount} city/cities are linked to it. Delete them first.`);
    }
    const deleted = await State.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'State not found');
    return apiResponse(res, 200, 'State deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting state', { error: error.message });
  }
};

// ========================
// CITIES
// ========================
const getCities = async (req, res) => {
  try {
    const clauses = [buildStatusClause(req.query.status)];
    if (req.query.state_id) {
      clauses.push({ state_id: String(req.query.state_id) });
    } else if (req.query.country_id) {
      const statesInCountry = await State.find({ country_id: String(req.query.country_id) }).select('_id').lean();
      clauses.push({ state_id: { $in: statesInCountry.map((s) => String(s._id)) } });
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegExp(String(req.query.search).trim()), 'i');
      clauses.push({ $or: [{ name: regex }, { city: regex }] });
    }

    const [countries, states, items] = await Promise.all([
      Country.find().select('name country').lean(),
      State.find().select('name state country_id').lean(),
      City.find(combineClauses(clauses)).sort({ name: 1 }).lean()
    ]);

    const countryMap = new Map(countries.map((c) => [String(c._id), c.name || c.country || '']));
    const stateMap = new Map(states.map((s) => [String(s._id), s]));
    return apiResponse(res, 200, 'Cities fetched successfully', items.map((c) => formatCity(c, stateMap, countryMap)));
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching cities', { error: error.message });
  }
};

const saveCity = async (req, res) => {
  try {
    const isEdit = Boolean(req.params.id);
    if (isEdit && !mongoose.isValidObjectId(req.params.id)) return apiResponse(res, 400, 'Invalid city ID');
    const existing = isEdit ? await City.findById(req.params.id) : null;
    if (isEdit && !existing) return apiResponse(res, 404, 'City not found');

    const state_id = req.body.state_id !== undefined ? String(req.body.state_id).trim() : (existing?.state_id || '');
    const name = req.body.name !== undefined ? String(req.body.name).trim() : (existing?.name || '');
    if (!state_id || !mongoose.isValidObjectId(state_id)) return apiResponse(res, 400, 'Please select a valid state');
    if (!name) return apiResponse(res, 400, 'City name is required');

    const state = await State.findById(state_id).lean();
    if (!state) return apiResponse(res, 404, 'Selected state not found');

    const dup = await City.findOne({
      state_id: String(state_id),
      name: new RegExp(`^${escapeRegExp(name)}$`, 'i'),
      ...(existing ? { _id: { $ne: existing._id } } : {})
    }).lean();
    if (dup) return apiResponse(res, 400, 'City already exists under this state');

    const doc = existing || new City();
    doc.state_id = String(state_id);
    doc.name = name;
    doc.city = name;
    if (req.body.status !== undefined) doc.status = Number(req.body.status);
    else if (!isEdit) doc.status = 1;

    await doc.save();
    const country = state.country_id && mongoose.isValidObjectId(state.country_id)
      ? await Country.findById(state.country_id).select('name country').lean()
      : null;
    const countryMap = country ? new Map([[String(country._id), country.name || country.country || '']]) : new Map();
    const stateMap = new Map([[String(state._id), state]]);

    return apiResponse(res, isEdit ? 200 : 201, isEdit ? 'City updated successfully' : 'City added successfully', formatCity(doc.toObject(), stateMap, countryMap));
  } catch (error) {
    return apiResponse(res, 500, 'Error saving city', { error: error.message });
  }
};

const deleteCity = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return apiResponse(res, 400, 'Invalid city ID');
    const deleted = await City.findByIdAndDelete(id);
    if (!deleted) return apiResponse(res, 404, 'City not found');
    return apiResponse(res, 200, 'City deleted successfully');
  } catch (error) {
    return apiResponse(res, 500, 'Error deleting city', { error: error.message });
  }
};

module.exports = {
  getAllLocations,
  getCountries,
  saveCountry,
  deleteCountry,
  getStates,
  saveState,
  deleteState,
  getCities,
  saveCity,
  deleteCity
};
