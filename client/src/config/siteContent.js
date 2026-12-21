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

export const siteContent = {
  name: siteName,
  title: siteName + " - Trusted File Sharing Platform",
  logo: Logo,
  homeHref: "/",
  homeLabel: siteName + " home",
  mainNavigationLabel: "Main navigation",
  footerNavigationLabel: "Footer",
  copyright: "All rights reserved.",
  hero: {
    tagline: "Secure file transfer",
    headline: "Send files securely.",
    highlightedHeadline: "Stay in control.",
    description:
      siteName +
      " is built for sending sensitive files, controlling who can access them, and following transfers from upload to receipt.",
    workspace: { label: "Open workspace", href: "/home", loginHref: "/login" },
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
      "Sign-in is available now. The encrypted upload backend is ready, and the browser workspace for uploading and sharing files is in development.",
    capabilities: [
      {
        title: "Encrypted upload",
        icon: FiUpload,
        description:
          "The server encrypts files before saving them to private storage. The upload form is in development.",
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
          "Planned sharing controls let you choose who can view or download a file and revoke access later.",
      },
      {
        title: "Expiring links",
        icon: FiLink,
        description:
          "Planned share links will expire after a time you set. You’ll also be able to revoke a link early.",
      },
      {
        title: "Transfer status and file activity",
        icon: FiActivity,
        description:
          "The planned workspace will show transfer progress and file activity, including view counts.",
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
    email: "queries@thelockbox.com",
    form: {
      emailLabel: "Your email",
      emailPlaceholder: "you@example.com",
      messageLabel: "Message",
      messagePlaceholder: "How can we help?",
      deliveryNote: "Opens a draft in your email app.",
      submitLabel: "Open email draft",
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
        answer:
          "The upload backend accepts one file at a time, up to 10 MB. The upload form in the browser workspace is in development.",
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
          "The planned sharing controls let you choose recipients by email and grant view or download access. Expiring links will also be available when link sharing launches.",
      },
      {
        id: "expiry",
        topic: "Share links",
        question: "Will shared access expire?",
        answer:
          "Planned share links will offer expiry options of one hour, 24 hours, or seven days. File owners will be able to revoke access before it expires.",
      },
      {
        id: "activity",
        topic: "Transfer activity",
        question: "Will I be able to see when my files are viewed?",
        answer:
          "The planned transfer dashboard will show transfer status and view counts. The backend already records sign-in and upload events.",
      },
    ],
  },
  auth: {
    login: { heading: loginLabel, error: "Login failed" },
    signup: { heading: "Create an account", submitLabel: signupLabel },
    fields: { name: "Name", email: "Email", password: "Password" },
    loading: "Please wait…",
    separator: "or",
    google: "Continue with Google",
    signout: "Sign out",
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
    breadcrumbLabel: "Breadcrumb",
    uploadLabel: "Upload",
    description:
      "Choose a file and review how recipients will be able to access it.",
    picker: {
      heading: "Select a file",
      dropLabel: "Drag a file here",
      guidance:
        "One document, spreadsheet, presentation, image, or text file up to 10 MB.",
      chooseLabel: "Browse files",
      replaceLabel: "Replace file",
      removeLabel: "Remove file",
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
    preview: {
      action: "Preview transfer",
      heading: "Transfer preview",
      description: "This preview keeps the file on your device.",
    },
  },
  profile: {
    heading: "Profile",
    description: "Account details for your Lockbox workspace.",
  },
  admin: {
    heading: "Admin",
    description: "Administration tools will appear here.",
  },
  privacy: {
    heading: "Privacy Policy",
    description: siteName + " privacy policy is being prepared.",
  },
  terms: {
    heading: "Terms & Conditions",
    description: siteName + " terms and conditions are being prepared.",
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
  { id: "profile", label: siteContent.profile.heading, href: "/profile" },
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
