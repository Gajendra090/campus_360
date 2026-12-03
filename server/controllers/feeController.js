const crypto = require('crypto');
const FeePayment = require('../models/FeePayment');
const User = require('../models/User');
const { escapeRegex } = require('../middleware/mongoSanitize');

const VALID_SCHOLARSHIP_TYPES = [
  'None',
  'SSP Karnataka',
  'SNQ Quota',
  'Merit Waiver',
  'Sports Concession',
  'Management Quota',
  'Institutional',
];

const parseNonNegativeAmount = (val, label) => {
  if (val === undefined || val === null || val === '') return 0;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label} must be a valid non-negative number.`);
  }
  return Math.round(num * 100) / 100;
};

const computeFeeTotals = ({
  totalTuitionFee,
  scholarshipOrConcession = 0,
  additionalCharges = 0,
  lateFeeCharged = 0,
  amountPaid = 0,
}) => {
  if (scholarshipOrConcession > totalTuitionFee + additionalCharges) {
    throw new Error(
      'Scholarship/concession cannot exceed Total Fees plus Additional Charges.'
    );
  }

  const netPayable = Math.max(
    0,
    Math.round(
      (totalTuitionFee - scholarshipOrConcession + additionalCharges + lateFeeCharged) * 100
    ) / 100
  );
  const balancePending = Math.max(
    0,
    Math.round((netPayable - amountPaid) * 100) / 100
  );

  let paymentStatus = 'UNPAID';
  if (balancePending === 0) {
    paymentStatus = 'PAID';
  } else if (amountPaid > 0) {
    paymentStatus = 'PARTIALLY PAID';
  }

  return { netPayable, balancePending, paymentStatus };
};

const generateUniqueReceiptNumber = (student, academicYear) => {
  const yearPrefix = String(academicYear || new Date().getFullYear()).slice(0, 4);
  const studentTag = (student.collegeId || student._id.toString().slice(-6))
    .toString()
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RCP-${yearPrefix}-${studentTag}-${suffix}`;
};

const upsertStudentFeeRecord = async ({
  student,
  adminUser,
  totalTuitionFee,
  scholarshipOrConcession,
  scholarshipType,
  additionalCharges,
  additionalChargesReason,
  academicYear,
  semester,
  dueDate,
  isIndividual,
  reason,
  actionType,
}) => {
  const existing = await FeePayment.findOne({
    student: student._id,
    academicYear,
    semester,
  });

  const resolvedDueDate = dueDate
    ? new Date(dueDate)
    : existing?.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const lateFee = existing ? existing.lateFeeCharged || 0 : 0;
  const amountPaid = existing ? existing.amountPaid || 0 : 0;

  const { netPayable, balancePending, paymentStatus } = computeFeeTotals({
    totalTuitionFee,
    scholarshipOrConcession,
    additionalCharges,
    lateFeeCharged: lateFee,
    amountPaid,
  });

  const auditEntry = {
    actionType: actionType || (existing ? 'INDIVIDUAL_MODIFY' : 'INDIVIDUAL_ASSIGN'),
    previousTotalFee: existing ? existing.totalTuitionFee || 0 : 0,
    updatedTotalFee: totalTuitionFee,
    previousScholarship: existing ? existing.scholarshipOrConcession || 0 : 0,
    updatedScholarship: scholarshipOrConcession,
    previousAdditionalCharges: existing ? existing.additionalCharges || 0 : 0,
    updatedAdditionalCharges: additionalCharges,
    previousNetPayable: existing ? existing.netPayable || 0 : 0,
    updatedNetPayable: netPayable,
    modifiedAt: new Date(),
    modifiedBy: adminUser._id,
    modifiedByName: adminUser.name,
    reason:
      (reason && String(reason).trim()) ||
      (existing ? 'Fee structure updated by Admin' : 'Initial fee assignment by Admin'),
  };

  if (existing) {
    existing.studentName = student.name;
    existing.collegeId = student.collegeId || existing.collegeId || 'N/A';
    existing.department = student.department;
    existing.totalTuitionFee = totalTuitionFee;
    existing.scholarshipOrConcession = scholarshipOrConcession;
    existing.scholarshipType = VALID_SCHOLARSHIP_TYPES.includes(scholarshipType)
      ? scholarshipType
      : existing.scholarshipType || 'None';
    existing.additionalCharges = additionalCharges;
    existing.additionalChargesReason = additionalChargesReason || '';
    existing.netPayable = netPayable;
    existing.balancePending = balancePending;
    existing.paymentStatus = paymentStatus;
    existing.dueDate = resolvedDueDate;
    if (isIndividual) {
      existing.isIndividualAssignment = true;
    }
    existing.auditHistory.push(auditEntry);
    await existing.save();
    return { record: existing, isNew: false };
  }

  const created = await FeePayment.create({
    student: student._id,
    studentName: student.name,
    collegeId: student.collegeId || 'N/A',
    department: student.department,
    semester,
    academicYear,
    receiptNumber: generateUniqueReceiptNumber(student, academicYear),
    totalTuitionFee,
    scholarshipOrConcession,
    scholarshipType: VALID_SCHOLARSHIP_TYPES.includes(scholarshipType)
      ? scholarshipType
      : 'None',
    additionalCharges,
    additionalChargesReason: additionalChargesReason || '',
    lateFeeCharged: 0,
    netPayable,
    amountPaid: 0,
    balancePending,
    paymentStatus,
    isIndividualAssignment: Boolean(isIndividual),
    dueDate: resolvedDueDate,
    transactions: [],
    auditHistory: [auditEntry],
  });

  return { record: created, isNew: true };
};

// =============================================================================
// @desc    Get Logged-In Student's Fee Summary & Payment Ledger
// @route   GET /api/fees/my-fee
// @access  Private (Student — strictly scoped to req.user._id)
// =============================================================================
const getMyFeeDetails = async (req, res) => {
  try {
    const studentId = req.user._id;
    const records = await FeePayment.find({ student: studentId }).sort({
      semester: -1,
      updatedAt: -1,
    });

    if (!records.length) {
      return res.status(200).json({
        success: true,
        data: null,
        records: [],
      });
    }

    const requestedSemester = req.query.semester ? Number(req.query.semester) : null;
    const activeRecord = requestedSemester
      ? records.find((r) => r.semester === requestedSemester) || records[0]
      : records[0];

    return res.status(200).json({
      success: true,
      data: activeRecord,
      records,
    });
  } catch (error) {
    console.error('Get My Fee Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve fee details.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Process Student Online Fee Payment
// @route   POST /api/fees/pay
// @access  Private (Disabled until a verified payment gateway is integrated)
// =============================================================================
const processStudentOnlinePayment = async (req, res) => {
  return res.status(403).json({
    success: false,
    message:
      'Self-service online fee payment confirmation is disabled until a verified payment gateway is integrated. Please pay at the SDIT Accounts Desk for Admin verification and receipt generation.',
  });
};

// =============================================================================
// @desc    Get Financial Analytics & Student Fee Ledger
// @route   GET /api/fees/overview
// @access  Private (Admin, HOD)
// =============================================================================
const getFeeOverview = async (req, res) => {
  try {
    const { department, semester, academicYear, status, search } = req.query;

    const query = {};
    if (req.user.role === 'hod') {
      query.department = req.user.department;
    } else if (department && department !== 'ALL') {
      query.department = department.toUpperCase();
    }
    if (semester && semester !== 'ALL') query.semester = Number(semester);
    if (academicYear && academicYear !== 'ALL') query.academicYear = academicYear;

    if (status && status !== 'ALL') {
      if (status === 'PARTIALLY PAID' || status === 'PARTIAL') {
        query.paymentStatus = { $in: ['PARTIALLY PAID', 'PARTIAL'] };
      } else if (status === 'UNPAID' || status === 'PENDING') {
        query.paymentStatus = { $in: ['UNPAID', 'PENDING'] };
      } else {
        query.paymentStatus = status;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ studentName: regex }, { collegeId: regex }, { receiptNumber: regex }];
    }

    const pageNum = req.query.page ? Math.max(1, parseInt(req.query.page, 10) || 1) : null;
    const limitNum = req.query.limit
      ? Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 25))
      : null;

    let recordsQuery = FeePayment.find(query)
      .populate('auditHistory.modifiedBy', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    if (pageNum && limitNum) {
      recordsQuery = recordsQuery.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    const [summaryAgg, records] = await Promise.all([
      FeePayment.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalStudents: { $sum: 1 },
            totalTuitionProjected: { $sum: { $ifNull: ['$netPayable', 0] } },
            totalCollected: { $sum: { $ifNull: ['$amountPaid', 0] } },
            totalOutstanding: { $sum: { $ifNull: ['$balancePending', 0] } },
            totalScholarships: { $sum: { $ifNull: ['$scholarshipOrConcession', 0] } },
            totalAdditionalCharges: { $sum: { $ifNull: ['$additionalCharges', 0] } },
            paidCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, 1, 0] } },
            partialCount: {
              $sum: { $cond: [{ $in: ['$paymentStatus', ['PARTIALLY PAID', 'PARTIAL']] }, 1, 0] },
            },
            unpaidCount: {
              $sum: { $cond: [{ $in: ['$paymentStatus', ['UNPAID', 'PENDING']] }, 1, 0] },
            },
            overdueCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'OVERDUE'] }, 1, 0] } },
          },
        },
      ]),
      recordsQuery,
    ]);

    const agg = summaryAgg[0] || {};
    const totalStudents = agg.totalStudents || 0;
    const totalTuitionProjected = agg.totalTuitionProjected || 0;
    const totalCollected = agg.totalCollected || 0;
    const totalOutstanding = agg.totalOutstanding || 0;
    const totalScholarships = agg.totalScholarships || 0;
    const totalAdditionalCharges = agg.totalAdditionalCharges || 0;
    const paidCount = agg.paidCount || 0;
    const partialCount = agg.partialCount || 0;
    const unpaidCount = agg.unpaidCount || 0;
    const overdueCount = agg.overdueCount || 0;

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalStudents,
          totalTuitionProjected,
          totalCollected,
          totalOutstanding,
          totalScholarships,
          totalAdditionalCharges,
          paidCount,
          partialCount,
          unpaidCount,
          pendingCount: unpaidCount,
          overdueCount,
          collectionPercentage:
            totalTuitionProjected > 0
              ? Number(((totalCollected / totalTuitionProjected) * 100).toFixed(1))
              : 0,
        },
        records,
        ...(pageNum && limitNum
          ? {
              pagination: {
                total: totalStudents,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.max(1, Math.ceil(totalStudents / limitNum)),
              },
            }
          : {}),
      },
    });
  } catch (error) {
    console.error('Get Fee Overview Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve fee overview.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Search/Filter Students & Current Fee Status for Admin Assignment
// @route   GET /api/fees/students
// @access  Private (Admin only)
// =============================================================================
const getStudentsForFeeAssignment = async (req, res) => {
  try {
    const { search, department, semester, section, academicYear } = req.query;

    const studentQuery = { role: 'student', isActive: true };
    if (department && department !== 'ALL') studentQuery.department = department.toUpperCase();
    if (semester && semester !== 'ALL') studentQuery.semester = Number(semester);
    if (section && section !== 'ALL') studentQuery.section = section.toUpperCase();
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      studentQuery.$or = [{ name: regex }, { collegeId: regex }, { email: regex }];
    }

    const students = await User.find(studentQuery)
      .select('name email collegeId department semester section')
      .sort({ department: 1, semester: 1, collegeId: 1, name: 1 });

    const studentIds = students.map((s) => s._id);
    const feeQuery = { student: { $in: studentIds } };
    if (academicYear && academicYear !== 'ALL') feeQuery.academicYear = academicYear;
    if (semester && semester !== 'ALL') feeQuery.semester = Number(semester);

    const existingFees = await FeePayment.find(feeQuery).sort({ updatedAt: -1 });
    const feeByStudentId = {};
    existingFees.forEach((f) => {
      const sid = f.student.toString();
      if (!feeByStudentId[sid]) {
        feeByStudentId[sid] = f;
      }
    });

    const data = students.map((s) => {
      const existingFee = feeByStudentId[s._id.toString()] || null;
      return {
        _id: s._id,
        name: s.name,
        email: s.email,
        collegeId: s.collegeId,
        department: s.department,
        semester: s.semester,
        section: s.section,
        existingFee,
        hasIndividualAssignment: Boolean(existingFee?.isIndividualAssignment),
      };
    });

    const total = data.length;
    const pageNum = req.query.page ? Math.max(1, parseInt(req.query.page, 10) || 1) : null;
    const limitNum = req.query.limit
      ? Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 25))
      : null;
    const pagedData =
      pageNum && limitNum
        ? data.slice((pageNum - 1) * limitNum, pageNum * limitNum)
        : data;

    return res.status(200).json({
      success: true,
      count: pagedData.length,
      total,
      ...(pageNum && limitNum
        ? {
            page: pageNum,
            limit: limitNum,
            totalPages: Math.max(1, Math.ceil(total / limitNum)),
          }
        : {}),
      data: pagedData,
    });
  } catch (error) {
    console.error('Get Students for Fee Assignment Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve students for fee assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Assign or Update an Individual Student's Fee Structure
// @route   POST /api/fees/assign-individual
// @access  Private (Admin only)
// =============================================================================
const assignIndividualFee = async (req, res) => {
  try {
    const {
      studentId,
      totalTuitionFee,
      scholarshipOrConcession,
      scholarshipType = 'None',
      additionalCharges,
      additionalChargesReason = '',
      academicYear = '2026-2027',
      semester,
      dueDate,
      reason = '',
    } = req.body;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student selection is required.' });
    }

    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const parsedTotal = parseNonNegativeAmount(totalTuitionFee, 'Total academic fee');
    const parsedScholarship = parseNonNegativeAmount(scholarshipOrConcession, 'Scholarship');
    const parsedAdditional = parseNonNegativeAmount(additionalCharges, 'Additional charges');
    const resolvedSem = Number(semester || student.semester || 1);
    if (!Number.isInteger(resolvedSem) || resolvedSem < 1 || resolvedSem > 8) {
      return res.status(400).json({ success: false, message: 'Semester must be between 1 and 8.' });
    }

    const { record, isNew } = await upsertStudentFeeRecord({
      student,
      adminUser: req.user,
      totalTuitionFee: parsedTotal,
      scholarshipOrConcession: parsedScholarship,
      scholarshipType,
      additionalCharges: parsedAdditional,
      additionalChargesReason,
      academicYear: String(academicYear).trim(),
      semester: resolvedSem,
      dueDate,
      isIndividual: true,
      reason,
    });

    return res.status(isNew ? 201 : 200).json({
      success: true,
      message: isNew
        ? `Fee structure of ₹${record.netPayable.toLocaleString('en-IN')} assigned to ${student.name}.`
        : `Individual fee structure updated for ${student.name} (Net: ₹${record.netPayable.toLocaleString('en-IN')}).`,
      data: record,
    });
  } catch (error) {
    const statusCode = error.message.includes('must be') || error.message.includes('cannot exceed') ? 400 : 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to assign individual fee.',
    });
  }
};

const buildBulkFeeOperations = ({
  students,
  existingRecords = [],
  adminUser,
  totalTuitionFee,
  scholarshipOrConcession,
  scholarshipType,
  additionalCharges,
  additionalChargesReason,
  academicYear,
  semester,
  dueDate,
  excludeIndividual,
  reason,
}) => {
  const existingByKey = new Map();
  for (const rec of existingRecords) {
    existingByKey.set(`${rec.student.toString()}_${rec.semester}`, rec);
  }

  const bulkOps = [];
  const seenKeys = new Set();
  const now = new Date();
  const defaultDueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const validScholarship = VALID_SCHOLARSHIP_TYPES.includes(scholarshipType)
    ? scholarshipType
    : null;

  let createdCount = 0;
  let updatedCount = 0;
  let skippedIndividualCount = 0;

  for (const student of students) {
    const targetSem = semester || student.semester || 1;
    const key = `${student._id.toString()}_${targetSem}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const existing = existingByKey.get(key) || null;
    if (excludeIndividual && existing?.isIndividualAssignment) {
      skippedIndividualCount++;
      continue;
    }

    const lateFee = existing ? existing.lateFeeCharged || 0 : 0;
    const amountPaid = existing ? existing.amountPaid || 0 : 0;
    const resolvedDueDate = dueDate
      ? new Date(dueDate)
      : existing?.dueDate || defaultDueDate;

    const { netPayable, balancePending, paymentStatus } = computeFeeTotals({
      totalTuitionFee,
      scholarshipOrConcession,
      additionalCharges,
      lateFeeCharged: lateFee,
      amountPaid,
    });

    const resolvedScholarshipType =
      validScholarship || (existing ? existing.scholarshipType || 'None' : 'None');

    const auditEntry = {
      actionType: 'BULK_ASSIGN',
      previousTotalFee: existing ? existing.totalTuitionFee || 0 : 0,
      updatedTotalFee: totalTuitionFee,
      previousScholarship: existing ? existing.scholarshipOrConcession || 0 : 0,
      updatedScholarship: scholarshipOrConcession,
      previousAdditionalCharges: existing ? existing.additionalCharges || 0 : 0,
      updatedAdditionalCharges: additionalCharges,
      previousNetPayable: existing ? existing.netPayable || 0 : 0,
      updatedNetPayable: netPayable,
      modifiedAt: now,
      modifiedBy: adminUser._id,
      modifiedByName: adminUser.name,
      reason:
        (reason && String(reason).trim()) ||
        `Bulk fee assignment (${academicYear} • Sem ${targetSem})`,
    };

    if (existing) {
      bulkOps.push({
        updateOne: {
          filter: { _id: existing._id },
          update: {
            $set: {
              studentName: student.name,
              collegeId: student.collegeId || existing.collegeId || 'N/A',
              department: student.department,
              totalTuitionFee,
              scholarshipOrConcession,
              scholarshipType: resolvedScholarshipType,
              additionalCharges,
              additionalChargesReason: additionalChargesReason || '',
              netPayable,
              balancePending,
              paymentStatus,
              dueDate: resolvedDueDate,
              updatedAt: now,
            },
            $push: { auditHistory: auditEntry },
          },
        },
      });
      updatedCount++;
    } else {
      bulkOps.push({
        insertOne: {
          document: {
            student: student._id,
            studentName: student.name,
            collegeId: student.collegeId || 'N/A',
            department: student.department,
            semester: targetSem,
            academicYear,
            receiptNumber: generateUniqueReceiptNumber(student, academicYear),
            totalTuitionFee,
            scholarshipOrConcession,
            scholarshipType: resolvedScholarshipType,
            additionalCharges,
            additionalChargesReason: additionalChargesReason || '',
            lateFeeCharged: 0,
            netPayable,
            amountPaid: 0,
            balancePending,
            paymentStatus,
            isIndividualAssignment: false,
            dueDate: resolvedDueDate,
            auditHistory: [auditEntry],
            transactions: [],
            createdAt: now,
            updatedAt: now,
          },
        },
      });
      createdCount++;
    }
  }

  return { bulkOps, createdCount, updatedCount, skippedIndividualCount };
};

// =============================================================================
// @desc    Bulk Assign Common Fee Structure to Selected Students
// @route   POST /api/fees/assign-bulk
// @access  Private (Admin only)
// =============================================================================
const assignBulkFee = async (req, res) => {
  try {
    const {
      studentIds = [],
      academicYear = '2026-2027',
      semester,
      totalTuitionFee,
      scholarshipOrConcession,
      scholarshipType = 'None',
      additionalCharges,
      additionalChargesReason = '',
      dueDate,
      excludeIndividual = true,
      reason = '',
    } = req.body;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one student for bulk fee assignment.',
      });
    }

    const parsedTotal = parseNonNegativeAmount(totalTuitionFee, 'Total academic fee');
    const parsedScholarship = parseNonNegativeAmount(scholarshipOrConcession, 'Scholarship');
    const parsedAdditional = parseNonNegativeAmount(additionalCharges, 'Additional charges');
    // Validate net calculation upfront before touching any record
    computeFeeTotals({
      totalTuitionFee: parsedTotal,
      scholarshipOrConcession: parsedScholarship,
      additionalCharges: parsedAdditional,
    });

    const uniqueStudentIds = [...new Set(studentIds.map((id) => String(id)))];
    const cleanYear = String(academicYear).trim();
    const resolvedSemInput = semester ? Number(semester) : null;
    if (
      resolvedSemInput !== null &&
      (!Number.isInteger(resolvedSemInput) || resolvedSemInput < 1 || resolvedSemInput > 8)
    ) {
      return res.status(400).json({ success: false, message: 'Semester must be between 1 and 8.' });
    }

    const [students, existingRecords] = await Promise.all([
      User.find({
        _id: { $in: uniqueStudentIds },
        role: 'student',
        isActive: true,
      }).lean(),
      FeePayment.find({
        student: { $in: uniqueStudentIds },
        academicYear: cleanYear,
        ...(resolvedSemInput !== null ? { semester: resolvedSemInput } : {}),
      }).lean(),
    ]);

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No active student records matched your selection.',
      });
    }

    const { bulkOps, createdCount, updatedCount, skippedIndividualCount } =
      buildBulkFeeOperations({
        students,
        existingRecords,
        adminUser: req.user,
        totalTuitionFee: parsedTotal,
        scholarshipOrConcession: parsedScholarship,
        scholarshipType,
        additionalCharges: parsedAdditional,
        additionalChargesReason,
        academicYear: cleanYear,
        semester: resolvedSemInput,
        dueDate,
        excludeIndividual,
        reason,
      });

    if (bulkOps.length > 0) {
      await FeePayment.bulkWrite(bulkOps, { ordered: false });
    }

    return res.status(200).json({
      success: true,
      message: `Bulk fee assignment complete: ${createdCount} created, ${updatedCount} updated${
        skippedIndividualCount > 0
          ? `, ${skippedIndividualCount} skipped (existing individual assignments preserved)`
          : ''
      }.`,
      data: {
        createdCount,
        updatedCount,
        skippedIndividualCount,
        totalAffected: createdCount + updatedCount,
      },
    });
  } catch (error) {
    const statusCode = error.message.includes('must be') || error.message.includes('cannot exceed') ? 400 : 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to apply bulk fee assignment.',
    });
  }
};

// =============================================================================
// @desc    Modify an Individual Student's Fee with Mandatory Reason & Audit Log
// @route   PUT /api/fees/modify/:paymentRecordId
// @access  Private (Admin only)
// =============================================================================
const modifyIndividualFee = async (req, res) => {
  try {
    const { paymentRecordId } = req.params;
    const {
      totalTuitionFee,
      scholarshipOrConcession,
      scholarshipType = 'None',
      additionalCharges,
      additionalChargesReason = '',
      dueDate,
      reason,
    } = req.body;

    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A reason for modification is required for audit tracking.',
      });
    }

    const record = await FeePayment.findById(paymentRecordId);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Fee record not found.' });
    }

    const parsedTotal = parseNonNegativeAmount(totalTuitionFee, 'Total academic fee');
    const parsedScholarship = parseNonNegativeAmount(scholarshipOrConcession, 'Scholarship');
    const parsedAdditional = parseNonNegativeAmount(additionalCharges, 'Additional charges');

    const { netPayable, balancePending, paymentStatus } = computeFeeTotals({
      totalTuitionFee: parsedTotal,
      scholarshipOrConcession: parsedScholarship,
      additionalCharges: parsedAdditional,
      lateFeeCharged: record.lateFeeCharged || 0,
      amountPaid: record.amountPaid || 0,
    });

    record.auditHistory.push({
      actionType: 'INDIVIDUAL_MODIFY',
      previousTotalFee: record.totalTuitionFee || 0,
      updatedTotalFee: parsedTotal,
      previousScholarship: record.scholarshipOrConcession || 0,
      updatedScholarship: parsedScholarship,
      previousAdditionalCharges: record.additionalCharges || 0,
      updatedAdditionalCharges: parsedAdditional,
      previousNetPayable: record.netPayable || 0,
      updatedNetPayable: netPayable,
      modifiedAt: new Date(),
      modifiedBy: req.user._id,
      modifiedByName: req.user.name,
      reason: reason.trim(),
    });

    record.totalTuitionFee = parsedTotal;
    record.scholarshipOrConcession = parsedScholarship;
    record.scholarshipType = VALID_SCHOLARSHIP_TYPES.includes(scholarshipType)
      ? scholarshipType
      : record.scholarshipType || 'None';
    record.additionalCharges = parsedAdditional;
    record.additionalChargesReason = additionalChargesReason || '';
    if (dueDate) record.dueDate = new Date(dueDate);
    record.netPayable = netPayable;
    record.balancePending = balancePending;
    record.paymentStatus = paymentStatus;
    record.isIndividualAssignment = true;

    await record.save();

    const populated = await FeePayment.findById(record._id).populate(
      'auditHistory.modifiedBy',
      'name email'
    );

    return res.status(200).json({
      success: true,
      message: `Fee modified for ${record.studentName}. Updated Net Fee: ₹${netPayable.toLocaleString('en-IN')}.`,
      data: populated,
    });
  } catch (error) {
    const statusCode = error.message.includes('must be') || error.message.includes('cannot exceed') ? 400 : 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to modify individual fee.',
    });
  }
};

// =============================================================================
// @desc    Apply Scholarship or Fee Concession (with Audit Log)
// @route   POST /api/fees/scholarship
// @access  Private (Admin)
// =============================================================================
const applyScholarshipConcession = async (req, res) => {
  try {
    const { paymentRecordId, scholarshipType, concessionAmount } = req.body;

    const record = await FeePayment.findById(paymentRecordId);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Fee record not found.' });
    }

    const waiver = parseNonNegativeAmount(concessionAmount, 'Scholarship concession');
    const { netPayable, balancePending, paymentStatus } = computeFeeTotals({
      totalTuitionFee: record.totalTuitionFee,
      scholarshipOrConcession: waiver,
      additionalCharges: record.additionalCharges || 0,
      lateFeeCharged: record.lateFeeCharged || 0,
      amountPaid: record.amountPaid || 0,
    });

    record.auditHistory.push({
      actionType: 'SCHOLARSHIP_UPDATE',
      previousTotalFee: record.totalTuitionFee || 0,
      updatedTotalFee: record.totalTuitionFee || 0,
      previousScholarship: record.scholarshipOrConcession || 0,
      updatedScholarship: waiver,
      previousAdditionalCharges: record.additionalCharges || 0,
      updatedAdditionalCharges: record.additionalCharges || 0,
      previousNetPayable: record.netPayable || 0,
      updatedNetPayable: netPayable,
      modifiedAt: new Date(),
      modifiedBy: req.user._id,
      modifiedByName: req.user.name,
      reason: `Scholarship updated (${scholarshipType || 'None'})`,
    });

    record.scholarshipType = VALID_SCHOLARSHIP_TYPES.includes(scholarshipType)
      ? scholarshipType
      : 'None';
    record.scholarshipOrConcession = waiver;
    record.netPayable = netPayable;
    record.balancePending = balancePending;
    record.paymentStatus = paymentStatus;

    await record.save();

    return res.status(200).json({
      success: true,
      message: `Scholarship concession of ₹${waiver.toLocaleString('en-IN')} (${record.scholarshipType}) applied.`,
      data: record,
    });
  } catch (error) {
    const statusCode = error.message.includes('must be') || error.message.includes('cannot exceed') ? 400 : 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to apply scholarship concession.',
    });
  }
};

// =============================================================================
// @desc    Record Offline / Manual Cash / DD Payment
// @route   POST /api/fees/manual-record
// @access  Private (Admin)
// =============================================================================
const recordManualOfflinePayment = async (req, res) => {
  try {
    const {
      paymentRecordId,
      amount,
      paymentMethod = 'CASH',
      ddOrReceiptRef = '',
      notes = '',
    } = req.body;

    const record = await FeePayment.findById(paymentRecordId);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Fee record not found.' });
    }

    const payAmount = Number(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid payment amount.' });
    }
    if (payAmount > record.balancePending) {
      return res.status(400).json({
        success: false,
        message: `Amount exceeds pending balance of ₹${record.balancePending.toLocaleString('en-IN')}.`,
      });
    }

    const txId = `OFFLINE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    record.transactions.push({
      transactionId: txId,
      amount: Math.round(payAmount * 100) / 100,
      paymentDate: new Date(),
      paymentMethod,
      gatewayReference: ddOrReceiptRef || 'Cash-Counter',
      status: 'SUCCESS',
      recordedBy: req.user._id,
      notes: notes || 'Counter receipt collected by SDIT Accounts Desk',
    });

    record.amountPaid = Math.round((record.amountPaid + payAmount) * 100) / 100;
    const totals = computeFeeTotals({
      totalTuitionFee: record.totalTuitionFee,
      scholarshipOrConcession: record.scholarshipOrConcession || 0,
      additionalCharges: record.additionalCharges || 0,
      lateFeeCharged: record.lateFeeCharged || 0,
      amountPaid: record.amountPaid,
    });
    record.netPayable = totals.netPayable;
    record.balancePending = totals.balancePending;
    record.paymentStatus = totals.paymentStatus;

    await record.save();

    return res.status(200).json({
      success: true,
      message: `Counter receipt recorded for ₹${payAmount.toLocaleString('en-IN')}.`,
      data: record,
    });
  } catch (error) {
    console.error('Record Manual Payment Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record counter payment.',
      error: error.message,
    });
  }
};

module.exports = {
  getMyFeeDetails,
  processStudentOnlinePayment,
  getFeeOverview,
  getStudentsForFeeAssignment,
  assignIndividualFee,
  assignBulkFee,
  modifyIndividualFee,
  applyScholarshipConcession,
  recordManualOfflinePayment,
  upsertStudentFeeRecord,
  buildBulkFeeOperations,
  parseNonNegativeAmount,
  computeFeeTotals,
};
