import Logo from "../assets/logo.png";
import {
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaLinkedinIn,
} from "react-icons/fa";

import {
  FiActivity,
  FiLink,
  FiLock,
  FiMoon,
  FiShield,
  FiSun,
  FiUpload,
  FiUsers,
} from "react-icons/fi";

const siteName = "The Lockbox";
const loginLabel = "Login";
const signupLabel = "Sign up";
const profileHref = "/profile";

export const siteContent = {
  name: siteName,
  title: siteName + " - Trusted File Sharing Platform",
  logo: Logo,
  homeHref: "/",
  homeLabel: siteName + " home",
  mainNavigationLabel: "Main navigation",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  breadcrumbLabel: "Breadcrumb",
  footerNavigationLabel: "Footer",
  copyright: "All rights reserved.",
  hero: {
    tagline: "Secure file transfer",
    headline: "Send files securely.",
    highlightedHeadline: "Stay in control.",
    description:
      siteName +
      " is built for sending sensitive files, controlling who can access them, and following transfers from upload to receipt.",
    workspace: {
      label: "Open workspace",
      href: profileHref,
      loginHref: "/login",
    },
    features: { label: "Explore features", href: "#services" },
    verification: {
      caption: "Example verification record",
      label: "GENESIS_BLOCK:",
      value: "0x4f8b2d...91e3_SHA3_512_SECURE_ENCLAVE",
      status: "Verified",
    },
  },
  about: {
    heading: "About " + siteName,
    description:
      siteName +
      " is a university information security project built around a practical question: how can people stay in control of a sensitive file after they share it?",
    developers: [
      {
        name: "Daud Shafi Khan",
        initials: "DK",
        role: "Frontend Developer",
      },
      {
        name: "Hassan Shahid",
        initials: "HS",
        role: "Backend Developer",
      },
    ],
  },
  services: {
    heading: "File transfer features",
    description:
      "Upload files securely, share them with selected recipients, and review your account activity.",
    capabilities: [
      {
        title: "Encrypted upload",
        icon: FiUpload,
        description:
          "Upload a file from your workspace. The server encrypts it before saving it to private storage.",
      },
      {
        title: "Encryption options",
        icon: FiLock,
        description:
          "The current backend uses AES-256-GCM for files at rest. Choosing from available encryption options is planned.",
      },
      {
        title: "Recipient permissions",
        icon: FiUsers,
        description:
          "Choose who can view or download a file and revoke their access later.",
      },
      {
        title: "Expiring links",
        icon: FiLink,
        description:
          "Create links that expire after a time you set and revoke them early if needed.",
      },
      {
        title: "Transfer status and file activity",
        icon: FiActivity,
        description:
          "Check upload results, review account activity, and see how often each share link was accessed.",
      },
      {
        title: "Secure sign-in",
        icon: FiShield,
        description:
          "Create an account with email and password, or sign in with Google.",
      },
    ],
    workflow: {
      heading: "Planned transfer workflow",
      demoHeading: "Transfer demo video",
    },
  },
  contact: {
    heading: "Contact",
    pageHeading: "Contact " + siteName,
    description:
      "Get help with your account, ask about file transfers, or share feedback with the team.",
    address: "School of Electrical Engineering & Computer Sciences",
    phone: "+92 333 3030303",
    email: "thelockbox@gmail.com",
    form: {
      emailLabel: "Your email",
      emailPlaceholder: "you@example.com",
      messageLabel: "Message",
      messagePlaceholder: "How can we help?",
      deliveryNote: "Review and send in your email app.",
      submitLabel: "Open email app",
      subject: siteName + " support",
      replyLabel: "Reply to",
    },
  },
  faqs: {
    heading: "Frequently Asked Questions",
    description:
      "Answers about signing in, encrypted uploads, sharing permissions, and transfer activity.",
    searchLabel: "Search FAQs",
    empty: "No questions match your search.",
    support: {
      heading: "Still have a question?",
      description: "Get in touch with " + siteName + " team.",
      label: "Contact us",
    },
    entries: [
      {
        id: "sign-in",
        topic: "Account",
        question: "How do I sign in to The Lockbox?",
        answer:
          "Use the email and password you registered with, or choose Google sign-in on the login page.",
      },
      {
        id: "uploads",
        topic: "Uploads",
        question: "How large can an upload be?",
        answer: "The upload workspace accepts one file at a time, up to 10 MB.",
      },
      {
        id: "encryption",
        topic: "Encryption",
        question: "How are uploaded files encrypted?",
        answer:
          "The server uses AES-256-GCM to encrypt files before storing them privately. The current upload API uses this method for every file. Selectable encryption options are planned.",
      },
      {
        id: "permissions",
        topic: "Permissions",
        question: "Who will be able to see the files I share?",
        answer:
          "Choose recipients by email and grant view or download access. You can also create an expiring share link.",
      },
      {
        id: "expiry",
        topic: "Share links",
        question: "Will shared access expire?",
        answer:
          "Share links expire after one hour, 24 hours, or seven days. File owners can also revoke access before it expires.",
      },
      {
        id: "activity",
        topic: "Transfer activity",
        question: "Will I be able to see when my files are viewed?",
        answer:
          "Manage access shows the combined number of previews and downloads for each share link. Activity shows actions recorded for your account.",
      },
    ],
  },
  auth: {
    login: {
      heading: loginLabel,
      description:
        "Use the email and password or Google account you signed up with.",
      errorHeading: "Couldn’t log in",
      error:
        "We couldn’t sign you in right now. Give it another try in a moment.",
      credentials:
        "That email and password didn’t match. Check them and try again.",
    },
    signup: {
      heading: "Create an account",
      submitLabel: signupLabel,
      description: "Create an account to upload and share files.",
      errorHeading: "Couldn’t create your account",
      error:
        "We couldn’t create your account. Check your details or try signing in.",
    },
    invalidEmail: "Enter a valid email address and try again.",
    passwordLength: "Use a password between 8 and 128 characters.",
    existingAccount:
      "If you’ve used this email before, try logging in with your original sign-in method.",
    tooManyAttempts: "Too many attempts. Wait a few minutes, then try again.",
    connectionError:
      "We couldn’t reach the sign-in server. Check your connection and try again.",
    restricted:
      "This account can’t sign in right now. Contact the site administrator for help.",
    fields: { name: "Name", email: "Email", password: "Password" },
    separator: "or",
    google: "Continue with Google",
    googleError:
      "Google sign-in couldn’t start. Try again, or log in with email if you set a password.",
    googleErrorHeading: "Google sign-in unavailable",
    signout: "Sign out",
    signoutError: "Could not sign out. Try again.",
    checkingSession: "Checking your session…",
    sessionError: "We couldn’t check your session right now.",
  },
  settings: {
    heading: "Settings",
    href: "/settings",
    appearance: "Appearance",
    appearanceNote: "Your theme is saved on this device.",
    lightMode: { label: "Switch to light mode", icon: FiSun },
    darkMode: { label: "Switch to dark mode", icon: FiMoon },
    account: "Account",
  },
  workspace: {
    navigationLabel: "Workspace navigation",
    uploadLabel: "Upload",
    description: "Choose a file and set who can access it.",
    picker: {
      heading: "Select a file",
      dropLabel: "Drag a file here",
      guidance:
        "One document, spreadsheet, presentation, image, or text file up to 10 MB.",
      chooseLabel: "Browse files",
      replaceLabel: "Replace file",
      removeLabel: "Remove file",
      actions: "Selected file actions",
      previewError: "This file couldn’t be previewed.",
      previewExcerpt: "Showing the first 128 KB.",
      oneFile: "Choose one file at a time.",
      empty: "Choose a file that contains data.",
      tooLarge: "Choose a file that is 10 MB or smaller.",
      unsupported:
        "Choose a supported document, spreadsheet, presentation, image, or text file.",
    },
    details: {
      heading: "File details",
      size: "Size",
      type: "File type",
      emptyMetadata: "—",
      filename: "File name",
      filenamePlaceholder: "Choose a file first",
      filenameError:
        "Enter a valid file name without slashes or control characters.",
      encryption: "Encryption",
      encryptionOption: "AES-256-GCM",
      encryptionNote: "The server applies this encryption during upload.",
      access: "Who can access it",
      accessOptions: [
        { value: "private", label: "Only me" },
        { value: "person", label: "Specific recipient" },
        { value: "link", label: "Anyone with the link" },
      ],
      recipient: "Recipient email",
      recipientPlaceholder: "recipient@example.com",
      permissions: "Permission",
      permissionOptions: [
        { value: "view", label: "View only" },
        { value: "download", label: "View and download" },
      ],
      expiry: "Access expires after",
      noExpiry: "No expiry",
      expiryOptions: [
        { value: "1h", label: "1 hour" },
        { value: "24h", label: "24 hours" },
        { value: "7d", label: "7 days" },
      ],
    },
    transfer: {
      upload: "Upload file",
      uploaded: "File uploaded",
      failed: "Upload failed",
      done: "Done",
      privateSuccess: "Only you can access this file.",
      linkSuccess: "Send this link to the people you want to give access to.",
      shareError:
        "The upload succeeded. Check the file’s access settings to verify sharing.",
    },
  },
  apiErrors: {
    accessLoad: "Couldn’t open access settings. Try again in a moment.",
    sharedLoad: "Couldn’t load files shared with you. Try again in a moment.",
    load: "Could not load this information. Try again.",
    action: "Could not complete the request. Try again.",
    session: "Your session expired. Sign in again.",
    unavailable: "This item is unavailable or you no longer have access.",
    tooLarge: "The file exceeds the 10 MB limit.",
    unsupportedPreview: "Preview is unavailable for this file type.",
    cooldown: "Too many requests. Wait a moment and try again.",
    clipboard: "Could not copy automatically. Select and copy the text.",
    integrity: "Could not verify file integrity.",
  },
  notices: {
    confirmation: "Confirmation",
    information: "Information",
    dismiss: "OK",
    pageHeading: "This page couldn’t load",
    pageError:
      "Something went wrong loading this page. You can try it again or open another page.",
  },
  files: {
    heading: "All Files",
    href: "/files",
    accessHref: "/files/:fileId/access",
    previewHref: "/files/:fileId/preview",
    sharedPreviewHref: "/share/:token/preview",
    description: "Manage your uploads and open files shared with you.",
    owned: "My files",
    emptyOwned: "Your uploaded files will appear here.",
    received: "Shared with me",
    emptyReceived: "Files people share with you will appear here.",
    sharedBy: "Shared by",
    actions: "File actions",
    loading: "Loading…",
    retry: "Try again",
    download: "Download",
    copyHash: "Copy SHA-256",
    hashCopied: "File hash copied.",
    hashCopyError: "Could not copy the file hash.",
    verify: "Verify integrity",
    verified: "File integrity verified.",
    remove: "Delete file",
    confirmDelete:
      "This permanently deletes the file and revokes all access to it.",
    cancel: "Cancel",
    preview: "Preview file",
    previewInTab: "Open preview in a new tab",
    previewError: "Couldn’t open this preview. Try again in a moment.",
    previewPdfError:
      "This PDF couldn’t be opened. Try a different copy of the file.",
    previewPassword:
      "This PDF is password-protected. Ask the sender for a copy you can preview.",
    closePreview: "Close preview",
    previewNote:
      "This file type has no preview. You can download it if you have permission.",
    manage: "Manage access",
    ownerOnly: "You can manage access for files you own.",
    accessSummary: "File access summary",
    activeRecipients: "Active recipients",
    fileType: "File type",
    fileSize: "File size",
    linkAccessDetail: "Previews and downloads through share links",
    currentAccess: "Current access",
    newAccess: "New access",
    addRecipient: "Add a recipient",
    peopleHint: "Use the email address they sign in with.",
    existingPeople: "Recipients",
    links: "Share links",
    grant: "Grant access",
    accessActions: "Access actions",
    editAccess: "Edit access",
    update: "Save changes",
    revoke: "Revoke access",
    accessUpdated: "Access settings saved.",
    accessRevoked: "Access revoked.",
    invalidExpiry: "Choose an expiry in the future or leave it blank.",
    optionalExpiry: "Expires at (optional)",
    create: "Create link",
    linkWarning: "Copy this URL now. The full link is shown only once.",
    copyLink: "Copy link",
    copied: "Copied.",
    expiresAt: "Expires at",
    noShares: "No recipient access has been recorded.",
    noLinks: "No share links have been created.",
    expired: "Expired",
    revoked: "Revoked",
    active: "Active",
    accessCount: "Link accesses",
    unavailableLink:
      "This link may have expired, been turned off, or been copied incorrectly. Ask the sender for a new link.",
    unavailableLinkHeading: "Link unavailable",
    linkLoadHeading: "Couldn’t open the link",
    linkLoadMessage:
      "We couldn’t load this link right now. Check your connection and try again.",
    shareHeading: "Shared file",
    sharePermission: "Your access",
    shareViewHint: "The sender has allowed you to preview this file.",
    shareDownloadHint:
      "The sender has allowed you to preview or download this file.",
  },
  profile: {
    heading: "Profile",
    href: profileHref,
    overview: "Profile overview",
    description: "Your files and account settings.",
    uploaded: "Uploaded",
    shared: "Shared",
    received: "Received",
    recentUploaded: "Recently uploaded",
    recentShared: "Recently shared",
    recentReceived: "Recently received",
    nothingShared: "Files with active sharing will appear here.",
    refreshFiles: "Refresh files",
    recentFileFilter: "Show recent files",
    accountDetails: "Account details",
    saveName: "Save name",
    nameSaved: "Display name saved.",
    passwordHeading: "Change password",
    currentPassword: "Current password",
    newPassword: "New password",
    passwordSaved: "Password changed. Other sessions were signed out.",
    socialOnly:
      "Password changes are available for accounts with an email and password sign-in.",
  },
  activity: {
    apiPath: "/audit-logs/activity",
    heading: "Activity",
    description: "Review activity recorded for your account.",
    system: "System activity",
    empty: "No activity matches these filters.",
    action: "Action",
    result: "Result",
    time: "Date and time",
    resource: "Resource",
    actor: "Actor",
    unknownActor: "Anonymous or deleted account",
    success: "Succeeded",
    failure: "Failed",
    allActions: "All actions",
    userId: "Actor user ID",
    from: "From date",
    to: "To date",
    filter: "Apply filters",
    refresh: "Refresh activity",
    expired: "Expired",
    linkExpired: "Share link expired",
    accessFrom: "From",
    accessTo: "To",
    recipientActions: {
      SHARE_CREATE: "File access granted to you",
      SHARE_UPDATE: "Your file access changed",
      SHARE_REVOKE: "Your file access was revoked",
      SHARE_EXPIRED: "Your file access expired",
    },
    page: "Page",
    previous: "Previous",
    next: "Next",
    actionLabels: {
      AUTH_SIGN_IN: "Login",
      AUTH_SIGN_IN_FAILED: "Login attempt",
      AUTH_SIGN_OUT: "Logout",
      AUTH_SIGN_UP: "Sign up",
      FILE_UPLOAD: "File upload",
      FILE_UPLOAD_REJECTED: "Upload attempt",
      FILE_DOWNLOAD: "File download",
      FILE_PREVIEW: "File viewed",
      FILE_DELETE: "File deleted",
      SHARE_CREATE: "Access granted",
      SHARE_UPDATE: "Access changed",
      SHARE_REVOKE: "Access revoked",
      LINK_CREATE: "Link created",
      LINK_ACCESS: "Link opened",
      LINK_REVOKE: "Link revoked",
      INTEGRITY_FAILURE: "File check failed",
      ACCESS_DENIED: "Access denied",
      ADMIN_ROLE_CHANGE: "Role changed",
      ADMIN_BAN_USER: "Account status changed",
    },
    resourceLabels: {
      file: "File",
      user: "Account",
      auth: "Account",
      session: "Session",
      share: "Share",
      link: "Share link",
    },
    unknownAction: "Account activity",
  },
  admin: {
    heading: "Admin",
    description: "Manage accounts and review system activity.",
    users: "User accounts",
    search: "Search by email",
    searchAction: "Search",
    noUsers: "No accounts match this search.",
    role: "Role",
    saveRole: "Save role",
    ban: "Ban",
    unban: "Unban",
    banned: "Banned",
    active: "Active",
    saved: "Account updated.",
    confirmBan: "Ban this account and end its active sessions?",
  },
  privacy: {
    heading: "Privacy Policy",
    description: siteName + " privacy policy is being prepared.",
  },
  terms: {
    heading: "Terms & Conditions",
    description: siteName + " terms and conditions are being prepared.",
  },
  backendUnavailable: {
    heading: "Temporarily unavailable",
    description:
      "Sign-in, registration and file sharing are unavailable right now. Please try again later.",
    returnLabel: "Back to landing page",
  },
  notFound: {
    heading: "Page not found",
    description: "The page you requested does not exist.",
    returnLabel: "Back to landing page",
  },
};

export const navigationItems = [
  {
    id: "home",
    label: "Home",
    footerLabel: "Home",
    href: "/",
  },
  {
    id: "services",
    label: "Services",
    footerLabel: "Our Services",
    href: "/services",
  },
  {
    id: "about",
    label: "About",
    footerLabel: "About Us",
    href: "/about",
  },
  {
    id: "contact",
    label: "Contact Us",
    footerLabel: "Contact Us",
    href: "/contact",
  },
  {
    id: "faqs",
    label: "FAQs",
    footerLabel: "FAQs",
    href: "/faqs",
  },
];

export const workspaceLinks = [
  { id: "upload", label: siteContent.workspace.uploadLabel, href: "/home" },
  {
    id: "files",
    label: siteContent.files.heading,
    href: siteContent.files.href,
  },
  { id: "profile", label: siteContent.profile.heading, href: profileHref },
  { id: "activity", label: siteContent.activity.heading, href: "/activity" },
];

export const authLinks = [
  {
    label: signupLabel,
    footerLabel: "Create an Account",
    href: "/signup",
    variant: "plain",
  },
  {
    label: loginLabel,
    footerLabel: loginLabel,
    href: "/login",
    variant: "solid",
  },
];

export const legalLinks = [
  {
    label: "Privacy",
    footerLabel: siteContent.privacy.heading,
    href: "/privacy",
  },
  {
    label: "Terms",
    footerLabel: siteContent.terms.heading,
    href: "/terms",
  },
];

export const breadcrumbPages = [
  ...navigationItems,
  ...authLinks,
  ...workspaceLinks,
  {
    href: siteContent.files.accessHref,
    label: siteContent.files.manage,
    parent: { href: siteContent.files.href, label: siteContent.files.heading },
  },
  {
    href: siteContent.files.previewHref,
    label: siteContent.files.preview,
    parent: { href: siteContent.files.href, label: siteContent.files.heading },
  },
  {
    href: siteContent.files.sharedPreviewHref,
    label: siteContent.files.preview,
  },
  { href: "/s/:token/preview", label: siteContent.files.preview },
  ...legalLinks.map(({ href, footerLabel }) => ({
    href,
    label: footerLabel,
  })),
  { href: siteContent.settings.href, label: siteContent.settings.heading },
  { href: "/admin", label: siteContent.admin.heading },
  { href: "/share/:token", label: siteContent.files.shareHeading },
  { href: "/s/:token", label: siteContent.files.shareHeading },
];

// Encodes the message and reply address as body text in the support draft.
export function getContactDraftUrl(replyTo, message) {
  const { email, form } = siteContent.contact;
  const subject = encodeURIComponent(form.subject);
  const body = encodeURIComponent(
    `${message.trim().replace(/\r?\n/g, "\r\n")}\r\n\r\n${form.replyLabel}: ${replyTo.trim()}`,
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

// Keeps public links in the footer and shows account links for the current session.
export function getFooterGroups(accountLinks) {
  return [
    {
      heading: "Quick Links",
      links: navigationItems.map((item) => ({
        label: item.footerLabel,
        href: item.href,
      })),
    },
    {
      heading: "Resources & Support",
      links: [
        ...accountLinks.map((item) => ({
          label: item.footerLabel ?? item.label,
          href: item.href,
        })),
        {
          label: "Help & Support",
          href: "/contact",
        },
        ...legalLinks.map((item) => ({
          label: item.footerLabel,
          href: item.href,
        })),
      ],
    },
  ];
}

export const socialPlatforms = [
  {
    key: "facebook",
    label: "Facebook",
    icon: FaFacebookF,
    href: "",
  },
  {
    key: "instagram",
    label: "Instagram",
    icon: FaInstagram,
    href: "",
  },
  {
    key: "youtube",
    label: "YouTube",
    icon: FaYoutube,
    href: "",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    icon: FaLinkedinIn,
    href: "",
  },
];
