import Logo from "../assets/logo.png";
import {
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaLinkedinIn,
} from "react-icons/fa";

export const siteContent = {
  name: "The Lockbox",
  logo: Logo,
  homeHref: "/#home",
  copyright: "All rights reserved.",

  contact: {
    heading: "Contact",
    address: "School of Electrical Engineering & Computer Sciences",
    phone: "+92 333 3030303",
    email: "queries@thelockbox.com",
  },
};

export const navigationItems = [
  { id: "home", label: "Home", footerLabel: "Home" },
  { id: "services", label: "Services", footerLabel: "Our Services" },
  { id: "about", label: "About", footerLabel: "About Us" },
  { id: "contact", label: "Contact Us", footerLabel: "Contact Us" },
  { id: "faqs", label: "FAQs", footerLabel: "FAQs" },
];

export const authLinks = [
  {
    label: "Sign up",
    footerLabel: "Create an Account",
    href: "/signup",
    variant: "plain",
  },
  {
    label: "Login",
    footerLabel: "Login",
    href: "/login",
    variant: "solid",
  },
];

export const legalLinks = [
  { label: "Privacy", footerLabel: "Privacy Policy", href: "/privacy" },
  { label: "Terms", footerLabel: "Terms & Conditions", href: "/terms" },
];

export const footerGroups = [
  {
    heading: "Quick Links",
    links: navigationItems.map((item) => ({
      label: item.footerLabel,
      href: `/#${item.id}`,
    })),
  },
  {
    heading: "Resources & Support",
    links: [
      ...authLinks.map((item) => ({
        label: item.footerLabel,
        href: item.href,
      })),
      { label: "Help & Support", href: "/#contact" },
      ...legalLinks.map((item) => ({
        label: item.footerLabel,
        href: item.href,
      })),
    ],
  },
];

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