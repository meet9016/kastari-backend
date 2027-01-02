const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const {
  getOverview,
  getMyProfile,
  updateMyProfile,
  getDirectory,
  addMyMember,
  updateMyMember,
  deleteMyMember,
  getMyFamily,
  sendFamilyRequest,
  respondFamilyRequest,
  getMatrimonialData,
  saveMyBiodata,
  sendInterest,
  respondInterest,
  getCommunityFeed,
  rsvpEvent,
  createPost,
  toggleLikePost,
  commentPost,
  createPoll,
  votePoll,
  submitMemberRequest,
  getBusinessCareer,
  addMyBusiness,
  updateMyBusiness,
  deleteMyBusiness,
  addMyJob,
  updateMyJob,
  deleteMyJob,
  applyForJob,
  getCommitteeDonorsFacilities,
  submitDonationRequest
} = require('../controllers/memberPortalController');

router.use(protect);

router.get('/overview', getOverview);
router.get('/profile', getMyProfile);
router.put('/profile', parseForm, updateMyProfile);

router.get('/directory', getDirectory);
router.post('/directory/members', parseForm, addMyMember);
router.put('/directory/members/:id', parseForm, updateMyMember);
router.delete('/directory/members/:id', deleteMyMember);
router.get('/family', getMyFamily);
router.post('/family/requests', parseForm, sendFamilyRequest);
router.patch('/family/requests/:id', parseForm, respondFamilyRequest);

router.get('/matrimonial', getMatrimonialData);
router.post('/matrimonial/biodata', parseForm, saveMyBiodata);
router.put('/matrimonial/biodata/:id', parseForm, saveMyBiodata);
router.post('/matrimonial/interests', parseForm, sendInterest);
router.patch('/matrimonial/interests/:id', parseForm, respondInterest);

router.get('/community', getCommunityFeed);
router.post('/community/rsvp', parseForm, rsvpEvent);
router.post('/community/posts', parseForm, createPost);
router.post('/community/posts/:id/like', toggleLikePost);
router.post('/community/posts/:id/comment', parseForm, commentPost);
router.post('/community/polls', parseForm, createPoll);
router.post('/community/polls/:id/vote', parseForm, votePoll);
router.post('/community/requests', parseForm, submitMemberRequest);

router.get('/business-career', getBusinessCareer);
router.post('/businesses', parseForm, addMyBusiness);
router.put('/businesses/:id', parseForm, updateMyBusiness);
router.delete('/businesses/:id', deleteMyBusiness);
router.post('/jobs', parseForm, addMyJob);
router.put('/jobs/:id', parseForm, updateMyJob);
router.delete('/jobs/:id', deleteMyJob);
router.post('/jobs/:id/apply', parseForm, applyForJob);

router.get('/committee-donors', getCommitteeDonorsFacilities);
router.post('/donation-requests', parseForm, submitDonationRequest);

module.exports = router;
