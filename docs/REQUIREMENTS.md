# The Lockbox – Software Requirements Specification

## 1. Project Overview

The Lockbox is a web-based Secure File Sharing System developed as a university Information Security semester project.

The application allows registered users to securely upload, store, manage and share files. It focuses on implementing practical information security concepts, including authentication, authorization, encryption, data integrity and access control.

## 2. Project Objectives

The main objectives are:

- Provide secure user authentication and session management.
- Allow users to upload and manage their personal files.
- Provide controlled file-sharing functionality.
- Protect stored files through encryption.
- Ensure file integrity using cryptographic hashing.
- Prevent unauthorized access through access control mechanisms.
- Maintain records of important security-related activities.

## 3. User Roles

### 3.1 Registered User

A registered user can:

- Register and log in.
- Authenticate using Google.
- Manage their profile.
- Upload and manage personal files.
- Download their own files.
- Share files with other users.
- Configure sharing permissions.
- Create expiring share links.
- Revoke previously granted access.
- View relevant activity records.

### 3.2 Administrator

An administrator can:

- Access administrative functionality.
- View and manage user accounts.
- Monitor relevant system activity.
- Review audit logs.

Administrative access must be restricted through role-based authorization.

## 4. Functional Requirements

### FR-01: User Registration and Authentication

The system shall allow users to register and log in using email and password. Google OAuth authentication shall also be supported.

### FR-02: Session Management

The system shall maintain authenticated sessions and allow users to log out securely.

### FR-03: User Profile Management

Users shall be able to view and manage basic profile information.

### FR-04: File Upload

Users shall be able to upload files. The backend shall validate file size, MIME type and other relevant file properties before accepting uploads.

### FR-05: Secure File Storage

Uploaded files shall be stored in private cloud storage using Supabase Storage. Unauthorized users must not be able to access stored files directly.

### FR-06: File Management

Users shall be able to view their uploaded files, download them and delete files they own.

### FR-07: File Sharing

Users shall be able to share their files with other registered users.

### FR-08: Sharing Permissions

File owners shall be able to configure the permissions granted to recipients, including viewing and downloading.

### FR-09: Expiring Share Links

Users shall be able to generate shareable links with configurable expiration periods.

### FR-10: Access Revocation

File owners shall be able to revoke previously granted sharing permissions and disable shared links.

### FR-11: File Integrity Verification

The system shall generate cryptographic hashes for uploaded files and use them to verify file integrity when appropriate.

### FR-12: Audit Logging

The system shall maintain records of important activities, including uploads, downloads, sharing, permission changes and access revocation.

### FR-13: Administrative Functionality

The system shall provide administrative functionality with role-based access restrictions.

## 5. Security Requirements

### 5.1 Authentication

- Passwords must be securely hashed.
- Sessions must be handled securely.
- Authentication must be required for protected operations.

### 5.2 Authorization

- Users must only access files they own or have permission to access.
- Administrative endpoints must require administrator privileges.
- File permissions must be enforced on the backend.

### 5.3 Data Encryption

- AES-256-GCM shall be used for file encryption at rest.
- HTTPS/TLS shall protect data transmitted between the client and server.
- Encryption keys must be protected and must not be exposed to the frontend.

### 5.4 File Integrity

- SHA-256 hashing shall be used for file integrity verification.
- The system shall detect unexpected changes to file contents.

### 5.5 Input and File Validation

- Validate uploaded file types and sizes.
- Reject invalid or unsupported uploads.
- Validate and sanitize user input.
- Prevent unauthorized file operations.

### 5.6 Additional Protections

- Implement rate limiting on sensitive endpoints.
- Protect against common web application vulnerabilities.
- Avoid exposing sensitive information in error messages.
- Record important security-related events.

## 6. Non-Functional Requirements

**Security:** The application should enforce authentication, authorization and secure file handling.

**Usability:** The interface should be straightforward and easy to navigate.

**Reliability:** File operations should handle errors without corrupting stored data.

**Maintainability:** The application should use modular frontend and backend structures.

**Performance:** Uploading, downloading and managing files should be reasonably responsive for the intended project scope.

## 7. Project Scope and Limitations

The Lockbox is an academic semester project intended to demonstrate practical information security concepts.

The implementation will prioritize essential functionality and security mechanisms rather than production-level scalability.

The initial scope does not include:

- Real-time collaborative file editing.
- Large-scale enterprise storage management.
- Distributed infrastructure.
- Advanced enterprise key-management systems.
