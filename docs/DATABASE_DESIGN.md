# BloodConnect — Database Design Documentation

**Database Engine:** MongoDB (Mongoose ODM)

## Collections & Relationships

1. **`users` (`User`)**
   - Primary authentication & role record (`donor`, `patient`, `hospital`, `admin`).
   - Unique `email` index, compound `{ role, isActive, isSuspended }` index.
   - Sensitive fields (`passwordHash`, `passwordResetTokenHash`, `passwordResetExpiresAt`) marked `select: false`.

2. **`donorprofiles` (`DonorProfile`)**
   - `1:1` reference to `User` (`user` unique index).
   - Stores `age` (18–65), `weightKg` (40–250), `bloodGroup` (enum), `availabilityStatus` (`available` | `unavailable` | `cooldown`), `verificationStatus` (`pending` | `verified` | `flagged`), `lastDonationDate`, `totalDonations`, `contactPreferences`, and GeoJSON `location.coordinates`.
   - Indexes: `2dsphere` on `location.coordinates` and compound `{ bloodGroup, availabilityStatus, 'location.city' }`.

3. **`patientprofiles` (`PatientProfile`)**
   - `1:1` reference to `User` (`user` unique index).
   - Stores optional `bloodGroup`, `emergencyContactName`, `emergencyContactPhone`, and location.

4. **`hospitals` (`Hospital`)**
   - `1:1` reference to `User` (`user` unique index).
   - Unique `registrationNumber` constraint, `verificationStatus` (`pending` | `verified` | `rejected`), `verifiedBy` ref `User`, `hasBloodBank`, `emergencyDeskPhone`, and GeoJSON `2dsphere` index.

5. **`bloodrequests` (`BloodRequest`)**
   - References `requester` (`User`) and optional `hospitalRef` (`Hospital`).
   - Stores `bloodGroup`, `componentType` (`rbc` | `whole_blood` | `plasma` | `platelets`), `unitsRequired` (1–20), `unitsFulfilled`, `urgencyLevel` (`critical` | `urgent` | `standard`), `status` (`Pending` | `Matching Donors` | `Donor Responded` | `Fulfilled` | `Cancelled` | `Expired`), embedded `responses[]` with `consentToShareContact` flag, and `2dsphere` location index.

6. **`donationrecords` (`DonationRecord`)**
   - References `donor` (`User`), `donorProfile` (`DonorProfile`), and optional `bloodRequest` (`BloodRequest`).
   - Compound index `{ donor: 1, donationDate: -1 }` for fast donor history queries.

7. **`notifications` (`Notification`)**
   - References `recipient` (`User`) and optional `relatedRequest` (`BloodRequest`).
   - Tracks `type`, `isRead`, and channel readiness (`inApp`, `emailSent`, `smsReady`, `pushReady`).
   - Compound index `{ recipient: 1, isRead: 1, createdAt: -1 }`.

8. **`adminlogs` (`AdminLog`)**
   - Immutable audit trail referencing `actor` (`User`), `action`, `targetType`, `targetId`, `details`, and `ipAddress`.

9. **`supporttickets` (`SupportTicket`)**
   - Contact & safety support desk submissions with optional `user` reference.
