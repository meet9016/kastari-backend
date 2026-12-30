const User = require('../models/userModels');
const MatrimonialProfile = require('../models/matrimonialModel');
const BusinessListing = require('../models/businessListingModel');
const JobListing = require('../models/jobListingModel');
const Donor = require('../models/donorModel');
const CommunityRequest = require('../models/communityRequestModel');
const Notification = require('../models/notificationModel');
const WadiBooking = require('../models/wadiBookingModel');
const NewsEvent = require('../models/newsEventModel');
const ManagementMember = require('../models/managementMemberModel');
const { apiResponse, fullName } = require('../utils/apiResponse');

const getReportSummary = async (req, res) => {
  try {
    const [
      membersTotal,
      membersApproved,
      membersPending,
      membersRejected,
      familiesTotal,
      matrimonialTotal,
      matrimonialApproved,
      businessesTotal,
      businessesApproved,
      jobsTotal,
      jobsApproved,
      donorsTotal,
      donationAgg,
      requestsTotal,
      requestsPending,
      requestsResolved,
      bookingsTotal,
      bookingsApproved,
      bookingsPending,
      newsTotal,
      committeeTotal,
      notificationsSent,
      genderBreakdown,
      donationsByPurpose,
      requestsByType,
      businessesByCategory
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ registration_status: 'approved' }),
      User.countDocuments({ registration_status: { $in: ['pending_review', 'in_progress'] } }),
      User.countDocuments({ registration_status: 'rejected' }),
      User.countDocuments({ $or: [{ familyHead: true }, { parent_member_id: null }, { parent_member_id: '' }] }),
      MatrimonialProfile.countDocuments(),
      MatrimonialProfile.countDocuments({ approval_status: 'approved' }),
      BusinessListing.countDocuments(),
      BusinessListing.countDocuments({ approval_status: 'approved' }),
      JobListing.countDocuments(),
      JobListing.countDocuments({ approval_status: 'approved' }),
      Donor.countDocuments(),
      Donor.aggregate([
        { $match: { payment_status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      CommunityRequest.countDocuments(),
      CommunityRequest.countDocuments({ status: 'pending' }),
      CommunityRequest.countDocuments({ status: { $in: ['approved', 'resolved'] } }),
      WadiBooking.countDocuments(),
      WadiBooking.countDocuments({ status: 'approved' }),
      WadiBooking.countDocuments({ status: 'pending' }),
      NewsEvent.countDocuments(),
      ManagementMember.countDocuments({ status: 1 }),
      Notification.countDocuments({ delivery_status: 'sent' }),
      User.aggregate([{ $group: { _id: { $ifNull: ['$gender', 'Unspecified'] }, count: { $sum: 1 } } }]),
      Donor.aggregate([
        { $match: { payment_status: { $ne: 'cancelled' } } },
        { $group: { _id: { $ifNull: ['$purpose', 'General Fund'] }, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { amount: -1 } },
        { $limit: 8 }
      ]),
      CommunityRequest.aggregate([
        { $group: { _id: { $ifNull: ['$request_type', 'General'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      BusinessListing.aggregate([
        { $group: { _id: { $ifNull: ['$category', 'Services'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ])
    ]);

    return apiResponse(res, 200, 'Report summary generated successfully', {
      kpis: {
        members: { total: membersTotal, approved: membersApproved, pending: membersPending, rejected: membersRejected },
        families: { total: familiesTotal },
        matrimonial: { total: matrimonialTotal, approved: matrimonialApproved },
        businesses: { total: businessesTotal, approved: businessesApproved },
        jobs: { total: jobsTotal, approved: jobsApproved },
        donors: { total: donorsTotal, total_amount: Number(donationAgg[0]?.total || 0) },
        requests: { total: requestsTotal, pending: requestsPending, resolved: requestsResolved },
        bookings: { total: bookingsTotal, approved: bookingsApproved, pending: bookingsPending },
        newsEvents: { total: newsTotal },
        committee: { total: committeeTotal },
        notifications: { sent: notificationsSent }
      },
      charts: {
        membersByGender: genderBreakdown.map((g) => ({ name: g._id || 'Unspecified', value: g.count })),
        donationsByPurpose: donationsByPurpose.map((d) => ({ name: d._id || 'General Fund', amount: d.amount, count: d.count })),
        requestsByType: requestsByType.map((r) => ({ name: r._id || 'General', count: r.count })),
        businessesByCategory: businessesByCategory.map((b) => ({ name: b._id || 'Services', count: b.count }))
      }
    });
  } catch (error) {
    return apiResponse(res, 500, 'Error generating report summary', { error: error.message });
  }
};

const getExportData = async (req, res) => {
  try {
    const type = String(req.params.type || '').toLowerCase();
    let rows = [];
    let filename = `${type}-report`;

    switch (type) {
      case 'members': {
        const docs = await User.find().select('-password').sort({ createdAt: -1 }).lean();
        rows = docs.map((u) => ({
          'Member ID': u.member_id || '',
          'Full Name': fullName(u),
          'Mobile': u.number || '',
          'Email': u.email || '',
          'Gender': u.gender || '',
          'Blood Group': u.blood_group || '',
          'Marital Status': u.marital_status || '',
          'City': u.city || '',
          'Village': u.village || '',
          'Occupation': u.occupation || '',
          'Registration Status': u.registration_status || '',
          'Account Status': Number(u.status) === 1 ? 'Active' : 'Inactive'
        }));
        break;
      }
      case 'families': {
        const heads = await User.find({ $or: [{ familyHead: true }, { parent_member_id: null }, { parent_member_id: '' }] }).select('-password').lean();
        rows = heads.map((h) => ({
          'Head Member ID': h.member_id || '',
          'Family Head': fullName(h),
          'Mobile': h.number || '',
          'City': h.city || '',
          'Village': h.village || '',
          'Peta Jati': h.peta_jati || '',
          'Address': h.address || ''
        }));
        break;
      }
      case 'matrimonial': {
        const docs = await MatrimonialProfile.find().sort({ createdAt: -1 }).lean();
        rows = docs.map((p) => ({
          'Profile Code': p.profile_code || '',
          'Full Name': p.full_name || '',
          'Gender': p.gender || '',
          'Age': p.age ?? '',
          'Marital Status': p.marital_status || '',
          'Education': p.education || '',
          'Occupation': p.occupation || '',
          'City': p.city || '',
          'Gotra': p.gotra || '',
          'Contact': p.contact_number || '',
          'Approval Status': p.approval_status || ''
        }));
        break;
      }
      case 'businesses': {
        const docs = await BusinessListing.find().sort({ createdAt: -1 }).lean();
        rows = docs.map((b) => ({
          'Business Code': b.business_code || '',
          'Business Name': b.business_name || '',
          'Owner Name': b.owner_name || '',
          'Category': b.category || '',
          'Phone': b.phone || '',
          'Email': b.email || '',
          'City': b.city || '',
          'Approval Status': b.approval_status || '',
          'Status': Number(b.status) === 1 ? 'Active' : 'Inactive'
        }));
        break;
      }
      case 'jobs': {
        const docs = await JobListing.find().sort({ createdAt: -1 }).lean();
        rows = docs.map((j) => ({
          'Job Code': j.job_code || '',
          'Job Title': j.title || '',
          'Company': j.company_name || '',
          'Type': j.job_type || '',
          'Location': j.location || '',
          'Experience': j.experience || '',
          'Salary': j.salary_range || '',
          'Contact Phone': j.contact_phone || '',
          'Approval Status': j.approval_status || ''
        }));
        break;
      }
      case 'donors': {
        const docs = await Donor.find().sort({ donation_date: -1 }).lean();
        rows = docs.map((d) => ({
          'Receipt No': d.receipt_no || '',
          'Donor Name': d.is_anonymous ? 'Anonymous' : (d.donor_name || ''),
          'Phone': d.phone || '',
          'City': d.city || '',
          'Amount': Number(d.amount ?? 0),
          'Currency': d.currency || 'INR',
          'Donation Type': d.donation_type || '',
          'Purpose': d.purpose || '',
          'Payment Status': d.payment_status || '',
          'Reference No': d.reference_no || '',
          'Date': d.donation_date ? new Date(d.donation_date).toISOString().slice(0, 10) : ''
        }));
        break;
      }
      case 'requests': {
        const docs = await CommunityRequest.find().sort({ createdAt: -1 }).lean();
        rows = docs.map((r) => ({
          'Request Code': r.request_code || '',
          'Requester': r.requester_name || '',
          'Phone': r.phone || '',
          'Type': r.request_type || '',
          'Priority': r.priority || '',
          'Subject': r.subject || '',
          'Status': r.status || '',
          'Admin Remarks': r.admin_remarks || '',
          'Date': r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : ''
        }));
        break;
      }
      case 'bookings': {
        const docs = await WadiBooking.find().sort({ createdAt: -1 }).lean();
        rows = docs.map((b) => ({
          'Booking Code': b.booking_code || '',
          'Applicant': b.user_name || '',
          'Mobile': b.user_mobile || '',
          'Wadi / Place': b.place_name || '',
          'Booking Date': b.booking_date || '',
          'Slot': b.slot || '',
          'Event Type': b.event_type || '',
          'Status': b.status || '',
          'Admin Remarks': b.admin_remarks || ''
        }));
        break;
      }
      case 'news-events': {
        const docs = await NewsEvent.find().sort({ date: -1 }).lean();
        rows = docs.map((n) => ({
          'Title': n.title || '',
          'Category': n.category || '',
          'Location': n.location || '',
          'Date': n.date ? new Date(n.date).toISOString().slice(0, 10) : '',
          'Status': Number(n.status) === 1 ? 'Active' : 'Inactive'
        }));
        break;
      }
      default:
        return apiResponse(res, 400, 'Invalid report type');
    }

    return apiResponse(res, 200, 'Export data fetched', { filename, rows });
  } catch (error) {
    return apiResponse(res, 500, 'Error fetching export data', { error: error.message });
  }
};

module.exports = { getReportSummary, getExportData };
