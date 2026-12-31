# SG COMMERCE — Security Rules Specification

## 1. Data Invariants

1. **Default-Deny Catch-All**: Any collection or document path not explicitly allowlisted returns `PERMISSION_DENIED`.
2. **PII Isolation (`students`)**: Student phone numbers (`phoneNumber`, `normalizedPhoneNumber`) and account details are readable/writable strictly by verified administrators (`isAdmin()`). Students never query the Firestore `students` collection directly; they authenticate via the server-side `scrypt` phone-and-password endpoint and receive only their own session payload.
3. **No Password Exposure**: Password hashes and salts never appear in Firestore documents or frontend responses.
4. **Recording Isolation (`recordings`)**: Recording metadata documents in Firestore are admin-managed only and store only an opaque `videoAssetId` (never raw private video URLs). Active students fetch published recordings for their server-verified grade exclusively through `/api/student/recordings`.
5. **Email Spoofing Prevention**: Bootstrapped admin access checks `request.auth.token.email == 'treamx.png@gmail.com' && request.auth.token.email_verified == true`.
6. **Public Settings Boundary**: Only `/websiteSettings/public` is publicly readable (`allow get`). Listing or mutating `/websiteSettings` requires `isAdmin()`.
7. **Strict Validation & Temporal Integrity**: Every `create` validates `hasAll` + `hasOnly`, string length bounds, ID regex, and `createdAt == request.time`. Every `update` validates the entity helper, `affectedKeys().hasOnly(...)`, immutable `createdAt`, and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Attack Payloads

1. Unauthenticated read of `/students/stu-001` → `PERMISSION_DENIED`
2. Authenticated non-admin read of `/students/stu-001` → `PERMISSION_DENIED`
3. Unverified email spoof `{ email: "treamx.png@gmail.com", email_verified: false }` writing `/websiteSettings/public` → `PERMISSION_DENIED`
4. Shadow field injection on `/students/stu-001` create containing `password: "secret"` or `isAdmin: true` → `PERMISSION_DENIED`
5. Invalid Sri Lankan phone format `normalizedPhoneNumber: "0771234567"` (missing `+94`) → `PERMISSION_DENIED`
6. Invalid grade enum `grade: "Grade 12"` on `/recordings/rec-001` → `PERMISSION_DENIED`
7. Oversized ID injection (`studentId` > 128 chars or containing `../`) → `PERMISSION_DENIED`
8. Client-spoofed `createdAt` timestamp not equal to `request.time` → `PERMISSION_DENIED`
9. Updating immutable `createdAt` on `/recordings/rec-001` → `PERMISSION_DENIED`
10. Non-admin listing `/recordings` or `/students` → `PERMISSION_DENIED`
11. Value poisoning: writing 2,000-character string into `title` on `/recordings/rec-001` → `PERMISSION_DENIED`
12. Deleting `/websiteSettings/public` as a non-admin → `PERMISSION_DENIED`
