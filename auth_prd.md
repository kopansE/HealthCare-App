# Medical Scheduling System - Authentication Implementation

## Product Requirements Document (PRD)

### **Project Overview**

Transform the current admin-view medical scheduling system into a role-based authenticated system with proper user access controls while maintaining all existing functionality.

### **Success Criteria**

- Secure authentication for 3 user roles (Admin, Doctor, Patient)
- Zero breaking changes to existing functionality for admins
- Data isolation between doctors and patients
- Production-ready security implementation
- Seamless migration from current admin system

---

## **STAGE 1: Core Authentication Infrastructure**

### **Objective**: Establish secure user management and authentication foundation

### **Database Schema Updates**

#### **New User Model (`models/User.ts`)**

```typescript
interface IUser {
  _id: ObjectId;
  email: string; // Unique login identifier
  password: string; // bcrypt hashed with salt rounds 12+
  role: "admin" | "doctor" | "patient";
  isActive: boolean; // Account status

  // Role-specific linking
  doctorId?: ObjectId; // Links to existing Doctor collection
  patientId?: string; // Links to existing Patient collection (Israeli ID)

  // Security fields
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLogin?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;

  // Audit
  createdAt: Date;
  updatedAt: Date;
}
```

#### **Database Indexes**

- `email` (unique)
- `role`
- `doctorId`
- `patientId`
- `lockUntil` (TTL index)

#### **Default Admin Account**

- Email: `admin@clinic.system`
- Username: `admin121`
- Password: `admin121` (hashed with bcrypt)
- Role: `admin`
- Must be created via database seed script

### **Authentication Service (`services/AuthService.ts`)**

#### **Core Methods**

- `login(email, password)` - Returns JWT tokens
- `validatePassword(user, password)` - bcrypt comparison
- `generateTokens(user)` - Access + refresh tokens
- `verifyToken(token)` - JWT validation
- `refreshAccessToken(refreshToken)` - Token renewal
- `lockAccount(userId)` - After 5 failed attempts
- `unlockAccount(userId)` - Manual or automatic unlock

#### **Security Implementation**

- **Password Hashing**: bcrypt with salt rounds 12
- **Account Lockout**: 5 failed attempts = 30-minute lock
- **Token Strategy**:
  - Access Token: 30 minutes (JWT)
  - Refresh Token: 7 days (stored in HTTP-only cookie)

### **JWT Configuration**

```typescript
// Access Token Payload
{
  userId: string;
  email: string;
  role: 'admin' | 'doctor' | 'patient';
  doctorId?: string;
  patientId?: string;
  iat: number;
  exp: number;
}

// Environment Variables Required
JWT_SECRET=<random-256-bit-key>
JWT_REFRESH_SECRET=<different-random-256-bit-key>
JWT_ACCESS_EXPIRE=30m
JWT_REFRESH_EXPIRE=7d
```

### **API Endpoints (`routes/auth.ts`)**

- `POST /api/auth/login` - User authentication
- `POST /api/auth/logout` - Clear tokens
- `POST /api/auth/refresh` - Renew access token
- `GET /api/auth/me` - Current user info
- `POST /api/auth/change-password` - Password update

### **Acceptance Criteria**

- [ ] User model created with proper validation
- [ ] Password encryption working (bcrypt, 12 rounds)
- [ ] JWT tokens generated correctly
- [ ] Account lockout after 5 failed attempts
- [ ] Default admin account created
- [ ] All auth endpoints functional
- [ ] Token refresh mechanism working
- [ ] Password change functionality

### **Testing Requirements**

- Unit tests for password hashing/verification
- JWT token generation/validation tests
- Account lockout mechanism tests
- API endpoint integration tests

---

## **STAGE 2: Authentication Middleware & Login UI**

### **Objective**: Implement request authentication and user login interface

### **Authentication Middleware (`middleware/auth.ts`)**

#### **Middleware Functions**

- `authenticate` - Verify JWT token on protected routes
- `authorize(roles[])` - Role-based access control
- `optionalAuth` - Non-breaking middleware for gradual migration

#### **Token Extraction Strategy**

1. Authorization header: `Bearer <token>`
2. HTTP-only cookie: `accessToken`
3. Graceful fallback for existing admin sessions

### **Frontend Login System**

#### **Login Page (`app/login/page.tsx`)**

- **Tab Control**: Switch between Doctor/Patient login
- **Form Fields**:
  - Email/Username input
  - Password input (masked)
  - "Remember Me" checkbox
  - Role selector (Doctor/Patient tabs)
- **Error Handling**:
  - Invalid credentials
  - Account locked messages
  - Network errors
- **Loading States**: Login button disabled during authentication

#### **UI/UX Requirements**

- **Hebrew RTL Support**: All text in Hebrew
- **Responsive Design**: Mobile-friendly
- **Accessibility**: Proper labels and keyboard navigation
- **Visual Feedback**:
  - Success/error messages
  - Loading spinners
  - Form validation states

#### **Form Validation**

- Email format validation
- Password minimum length (8 characters)
- Rate limiting on frontend (prevent spam)
- Clear error messages in Hebrew

### **Authentication Context (`contexts/AuthContext.tsx`)**

```typescript
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  isAuthenticated: boolean;
}
```

### **Route Protection System**

- `ProtectedRoute` component
- `PublicRoute` component (redirects if authenticated)
- Role-based route guards
- Automatic token refresh logic

### **Security Headers & CORS**

- Helmet.js security headers
- Proper CORS configuration
- Rate limiting on auth endpoints (5 requests/minute)

### **Acceptance Criteria**

- [ ] Authentication middleware implemented
- [ ] Login page with tab control (Doctor/Patient)
- [ ] Hebrew RTL interface
- [ ] Form validation and error handling
- [ ] Authentication context working
- [ ] Route protection functional
- [ ] Token refresh automatic
- [ ] Security headers configured
- [ ] Rate limiting active

### **Testing Requirements**

- Login form component tests
- Authentication middleware tests
- Route protection tests
- Context provider tests
- End-to-end login flow tests

---

## **STAGE 3: Role-Based Access Control (RBAC) Implementation**

### **Objective**: Implement data filtering and role-based UI controls

### **Authorization Middleware Enhancement**

#### **Role-Specific Middleware**

- `adminOnly` - Full system access
- `doctorOnly` - Doctor + Admin access
- `patientOnly` - Patient + Admin access
- `ownershipCheck` - Resource ownership validation

#### **Data Filtering Logic**

```typescript
// Automatic query filtering based on role
Doctor Role:
  - Patients: Only those in doctor's scheduled operations
  - OperationDays: Only doctor's own operation days
  - Schedules: Only doctor's own schedules

Patient Role:
  - Patients: Only own patient record
  - Schedules: Only own scheduled operations
  - No access to other patients or doctors

Admin Role:
  - Full access to all data (current behavior)
```

### **Backend Route Updates**

#### **Patients Routes (`routes/patients.ts`)**

- Add authentication middleware to all routes
- Implement role-based data filtering
- Maintain existing API response format
- Add ownership validation for patient-specific routes

#### **Doctors Routes (`routes/doctors.ts`)**

- Protect with authentication
- Filter doctor list based on role
- Prevent cross-doctor data access

#### **Operation Days Routes (`routes/operationday.ts`)**

- Role-based filtering
- Doctors see only their operation days
- Patients see only days they're scheduled for

#### **Scheduler Routes (`routes/scheduler.ts`)**

- Enhanced with role-based patient filtering
- Doctors can only schedule their own operation days
- Patients can only view their schedules

### **Frontend Role-Based UI**

#### **Navigation System**

```typescript
Admin Navigation:
├── Dashboard (current admin view)
├── User Management
├── Patient Search
├── Operation Days
├── Batch Scheduling
└── Reports

Doctor Navigation:
├── My Dashboard
├── My Operation Days
├── Patient Search & Scheduling
├── My Schedule
└── Profile

Patient Navigation:
├── My Profile
├── My Appointments
├── Contact Information
└── Medical History
```

#### **Component Access Control**

- `RoleBasedComponent` wrapper
- Conditional rendering based on user role
- Feature flags for role-specific functionality

### **Database Migration Considerations**

- Link existing doctors to user accounts
- Preserve all existing data relationships
- Create migration script for smooth transition
- Backup strategy before migration

### **API Response Filtering**

- Transparent filtering - no API contract changes
- Performance optimization for filtered queries
- Proper error handling for unauthorized access
- Audit logging for sensitive data access

### **Acceptance Criteria**

- [ ] All existing routes protected with authentication
- [ ] Role-based data filtering functional
- [ ] No breaking changes to API responses
- [ ] Navigation adapted for each role
- [ ] Component-level access control
- [ ] Database migration successful
- [ ] Performance maintained with filtering
- [ ] Audit logging implemented

### **Testing Requirements**

- Role-based access tests for all endpoints
- Data filtering validation tests
- UI component access control tests
- Migration script tests
- Performance benchmarks

---

## **STAGE 4: Role-Specific Dashboards & Features**

### **Objective**: Create tailored user experiences for each role

### **Admin Dashboard (Enhanced Current View)**

- **User Management Panel**:
  - Create doctor accounts
  - Activate/deactivate users
  - Password reset functionality
  - View user activity logs
- **System Statistics**:
  - Total users by role
  - Login activity metrics
  - Failed login attempts monitoring
- **All Current Functionality**: Unchanged admin experience

### **Doctor Dashboard (`app/doctor/page.tsx`)**

- **My Operation Days**:
  - Calendar view of scheduled days
  - Create new operation days
  - View capacity and bookings
- **Patient Management**:
  - Search assigned patients
  - Schedule patients to operation days
  - View patient details and history
- **My Schedule**:
  - Daily/weekly operation schedule
  - Patient list for each day
  - Operation notes and updates
- **Profile Management**:
  - Update doctor information
  - Change password
  - Notification preferences

### **Patient Dashboard (`app/patient/page.tsx`)**

- **My Profile**:
  - View personal information
  - Update contact details
  - Medical history overview
- **My Appointments**:
  - Upcoming scheduled operations
  - Past operation history
  - Operation preparation instructions
- **Contact Updates**:
  - Phone number updates
  - Emergency contact information
  - Preferred communication method

### **Enhanced Search & Scheduling**

#### **Doctor Patient Search**

- Search only patients in doctor's operations
- Advanced filtering by operation type
- Quick scheduling workflow
- Patient assignment to operation days

#### **Patient Self-Service**

- View scheduled operations
- Download preparation instructions
- Update contact information
- Request appointment changes (future feature)

### **Notification System Foundation**

- Email notifications for:
  - Account creation
  - Password resets
  - Scheduled operations
  - Operation reminders
- SMS integration preparation (future)

### **Acceptance Criteria**

- [ ] Admin dashboard with user management
- [ ] Doctor dashboard fully functional
- [ ] Patient dashboard operational
- [ ] Role-specific search and filtering
- [ ] Patient self-service features
- [ ] Email notification system
- [ ] Profile management for all roles
- [ ] Responsive design for all dashboards

### **Testing Requirements**

- Dashboard functionality tests for each role
- Search and filtering accuracy tests
- Profile update functionality tests
- Notification system tests
- Cross-browser compatibility tests

---

## **STAGE 5: Security Hardening & Production Readiness**

### **Objective**: Implement enterprise-grade security and monitoring

### **Advanced Security Features**

#### **Password Security Enhancement**

- Password complexity requirements
- Password history (prevent reuse of last 5 passwords)
- Force password change on first login
- Password expiration policy (optional)

#### **Session Management**

- Concurrent session limits
- Session timeout warnings
- Force logout from all devices
- Suspicious activity detection

#### **Audit Logging System**

```typescript
interface AuditLog {
  userId: string;
  action: string;
  resource: string;
  resourceId?: string;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  success: boolean;
  details?: object;
}
```

#### **Rate Limiting Enhancement**

- Endpoint-specific rate limits
- User-based rate limiting
- IP-based rate limiting
- Gradual backoff for repeated violations

### **Data Protection**

#### **Sensitive Data Encryption**

- Encrypt patient medical information at rest
- Secure transmission of all data (HTTPS enforcement)
- Database field-level encryption for PII
- Secure backup procedures

#### **Input Validation & Sanitization**

- Comprehensive input validation on all endpoints
- SQL/NoSQL injection prevention
- XSS attack prevention
- CSRF protection

### **Monitoring & Alerting**

#### **Security Monitoring**

- Failed login attempt monitoring
- Unusual access pattern detection
- Multiple concurrent session alerts
- Privilege escalation attempt detection

#### **Performance Monitoring**

- Authentication endpoint performance
- Database query performance
- Token validation performance
- User session duration analytics

#### **Health Checks**

- Authentication service health
- Database connectivity checks
- Token validation service status
- Email notification service status

### **Compliance Preparation**

#### **GDPR Compliance Features**

- Data export functionality
- Right to be forgotten implementation
- Consent management system
- Data processing audit trails

#### **Medical Data Compliance**

- Access logging for all patient data
- Data retention policy implementation
- Secure data disposal procedures
- Incident response procedures

### **Backup & Recovery**

#### **User Data Backup**

- Automated user account backups
- Password hash secure storage
- Recovery procedures documentation
- Disaster recovery testing

#### **Migration Rollback Plan**

- Database rollback procedures
- Configuration rollback capability
- Emergency admin access procedures
- Service restoration protocols

### **Documentation**

#### **Technical Documentation**

- API authentication documentation
- Security configuration guide
- Deployment procedures
- Troubleshooting guide

#### **User Documentation**

- User role guides
- Password management instructions
- Security best practices
- FAQ for common issues

### **Acceptance Criteria**

- [ ] Advanced password security implemented
- [ ] Comprehensive audit logging active
- [ ] Rate limiting and security monitoring
- [ ] Data encryption and protection
- [ ] Input validation comprehensive
- [ ] Monitoring and alerting functional
- [ ] Compliance features implemented
- [ ] Backup and recovery procedures tested
- [ ] Documentation complete
- [ ] Security testing passed

### **Testing Requirements**

- Penetration testing
- Security vulnerability scanning
- Load testing with authentication
- Backup and recovery testing
- Compliance audit preparation

---

## **MIGRATION STRATEGY**

### **Zero-Downtime Deployment**

1. Deploy with authentication disabled (backward compatibility)
2. Create user accounts for existing doctors
3. Gradually enable authentication by role
4. Monitor and validate each stage
5. Complete migration with full authentication

### **Rollback Procedures**

- Configuration flags to disable authentication
- Database migration rollback scripts
- Emergency admin access procedures
- Service restoration protocols

### **User Training & Communication**

- Doctor training sessions for new interface
- Patient onboarding communication
- Admin user guide updates
- Support documentation updates

---

## **SUCCESS METRICS**

### **Security Metrics**

- Zero unauthorized data access incidents
- 100% password encryption compliance
- Sub-2-second authentication response time
- 99.9% authentication service uptime

### **User Experience Metrics**

- Login success rate > 95%
- User adoption rate by role
- Support ticket reduction
- User satisfaction surveys

### **Technical Metrics**

- API response time maintenance
- Database query performance
- Error rate monitoring
- System resource utilization

---

## **RISK MITIGATION**

### **Technical Risks**

- **Risk**: Authentication service failure
- **Mitigation**: Emergency admin bypass + monitoring

### **Security Risks**

- **Risk**: Data breach during migration
- **Mitigation**: Staged deployment + comprehensive testing

### **User Adoption Risks**

- **Risk**: Doctor resistance to new system
- **Mitigation**: Training + gradual rollout + feedback loop

### **Performance Risks**

- **Risk**: System slowdown with authentication
- **Mitigation**: Performance testing + optimization + monitoring

This comprehensive specification ensures a secure, scalable, and user-friendly authentication system while maintaining all existing functionality and preparing for future growth.
