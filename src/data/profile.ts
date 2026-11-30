/**
 * Single source of truth for all site content.
 * Edit text here — components only read from this file.
 *
 * Content is drawn from Taher_Jhabuawala_CV.pdf. Keep the two in sync.
 */

// ---------- Types ----------

export interface Link {
  label: string;
  href: string;
}

export interface Stat {
  value: string;
  label: string;
}

export interface SkillGroup {
  name: string;
  /** Short mono label shown above the group name. */
  tag: string;
  items: string[];
}

export interface Milestone {
  title: string;
  date: string;
}

export interface Role {
  company: string;
  location: string;
  title: string;
  start: string;
  end: string;
  /** Career steps within this role, oldest first. */
  milestones: Milestone[];
  highlights: string[];
}

export interface Project {
  title: string;
  /** Optional date range, shown only if present. */
  date?: string;
  problem: string;
  built: string[];
  tech: string[];
  /** Optional link (repo, demo). Card omits the link row if absent. */
  link?: Link;
}

export interface Education {
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  grade?: string;
}

export interface TerminalLine {
  cmd: string;
  out: string[];
}

export type CertStatus = 'earned' | 'in-progress' | 'preparing';

export interface Certification {
  name: string;
  issuer: string;
  status: CertStatus;
}

/**
 * Contact form provider.
 * - `netlify`: works automatically when hosted on Netlify.
 * - `formspree`: set `endpoint` to your Formspree form URL (works on any host).
 * - `none`: hide the form; only the mailto/contact links show.
 */
export type ContactForm =
  | { provider: 'netlify'; name: string }
  | { provider: 'formspree'; endpoint: string }
  | { provider: 'none' };

export interface Profile {
  name: string;
  shortName: string;
  title: string;
  /** Line under the name in the hero. */
  headline: string;
  tagline: string;
  /** Used for <meta name="description"> and social cards. */
  seoDescription: string;
  location: string;
  email: string;
  links: {
    github: Link;
    linkedin: Link;
  };
  /** Path under /public. */
  cvFile: string;
  /** Decorative terminal card in the hero. Keep it factual. */
  terminal: TerminalLine[];
  summary: string[];
  stats: Stat[];
  skills: SkillGroup[];
  experience: Role[];
  projects: Project[];
  education: Education[];
  certifications: Certification[];
  contactForm: ContactForm;
}

// ---------- Content ----------

export const profile: Profile = {
  name: 'Taher Idris Jhabuawala',
  shortName: 'Taher Jhabuawala',
  title: 'Cloud Engineer',
  headline: 'AWS · Azure · Windows Server · PowerShell & Python automation · Networking',
  tagline:
    'I keep 100+ client servers patched, monitored and running, and I write the PowerShell and Python automation that replaces manual checklists.',
  seoDescription:
    'Taher Jhabuawala: Cloud Engineer at a US-based MSP working across AWS, Azure, Windows Server, PowerShell and Python automation, networking and Zabbix monitoring.',
  location: 'Vadodara, Gujarat, India',
  email: 'taher13j@gmail.com',
  links: {
    github: { label: 'github.com/Taher-781', href: 'https://github.com/Taher-781' },
    linkedin: {
      label: 'linkedin.com/in/taher-jhabuawala-a65220204',
      href: 'https://www.linkedin.com/in/taher-jhabuawala-a65220204',
    },
  },
  cvFile: 'Taher_Jhabuawala_CV.pdf',

  terminal: [
    { cmd: 'whoami', out: ['taher.jhabuawala · Cloud Engineer @ OneUp Networks'] },
    { cmd: 'Get-Stack', out: ['AWS  Azure  Hyper-V  Windows Server', 'PowerShell  Python  Zabbix  BGP/SD-WAN'] },
    { cmd: 'Get-Scope', out: ['servers  : 100+', 'clients  : multiple, US-based', 'location : Vadodara, IN (remote)'] },
  ],

  summary: [
    'I work as a Cloud Engineer at OneUp Networks, a US-based managed service provider. I deliver cloud, server and network support for multiple US clients under strict SLAs, and I’m their primary technical point of contact.',
    'Day to day I work with AWS (EC2, IAM, VPC), Azure, Hyper-V, Windows Server 2019/2022/2025, Active Directory and Microsoft 365. When a task repeats, I script it. My PowerShell and Python tooling now handles provisioning, health checks and permission setup that used to be done by hand.',
    'I have a strong networking foundation (TCP/IP, DNS, BGP, SD-WAN, VLANs, VPNs, firewalls, packet analysis), and I own incidents from triage through root-cause resolution.',
  ],

  stats: [
    { value: '100+', label: 'Servers managed' },
    { value: '1+ yr', label: 'At a US-based MSP' },
    { value: 'US', label: 'Multiple client accounts' },
    { value: '8.87', label: 'B.Tech CGPA / 10' },
  ],

  skills: [
    {
      name: 'Cloud',
      tag: 'cloud',
      items: ['AWS EC2', 'AWS IAM', 'AWS VPC', 'Microsoft Azure', 'Azure Bot Service', 'Hyper-V'],
    },
    {
      name: 'Operating Systems',
      tag: 'os',
      items: [
        'Windows Server 2019',
        'Windows Server 2022',
        'Windows Server 2025',
        'Linux administration',
        'RDP / Remote Desktop Services',
      ],
    },
    {
      name: 'Identity & Access',
      tag: 'iam',
      items: [
        'Active Directory',
        'Group Policy (GPO)',
        'Duo MFA',
        'NTFS permissions',
        'Access-Based Enumeration',
        'Microsoft 365',
      ],
    },
    {
      name: 'Networking',
      tag: 'net',
      items: ['TCP/IP', 'DNS', 'BGP', 'SD-WAN', 'VLANs', 'VPNs', 'Firewalls', 'Wireshark', 'Scapy'],
    },
    {
      name: 'Automation',
      tag: 'automation',
      items: ['PowerShell', 'Python', 'Flask', 'REST APIs', 'Webhooks', 'CSV/Excel reporting'],
    },
    {
      name: 'Monitoring',
      tag: 'monitoring',
      items: ['Zabbix API', 'Zabbix alerting', 'Webhook integrations', 'Microsoft Teams bots', 'WhatsApp (Twilio) bots'],
    },
    {
      name: 'Security',
      tag: 'security',
      items: ['Server hardening', 'Patch management', 'DKIM / DNS email auth', 'AV/EDR troubleshooting'],
    },
    {
      name: 'Professional',
      tag: 'ops',
      items: [
        'Incident management',
        'Root-cause analysis',
        'SLA-driven support',
        'Requirement gathering',
        'Go-live support',
        'Technical documentation',
        'Client communication',
      ],
    },
  ],

  experience: [
    {
      company: 'OneUp Networks',
      location: 'Remote · US-based Managed Service Provider',
      title: 'Cloud Engineer',
      start: 'Dec 2024',
      end: 'Present',
      milestones: [
        { title: 'Joined as Cloud Engineer Intern', date: 'Dec 2024' },
        { title: 'Promoted to full-time Cloud Engineer', date: '2025' },
      ],
      highlights: [
        'Primary technical contact for multiple US-based clients. I manage 100+ servers and deliver cloud, server and network support under strict SLAs.',
        'Deploy, patch, harden and tune Windows Server 2019/2022/2025 environments, including client RDP and application servers.',
        'Configure and support AWS infrastructure (EC2, IAM, VPC) and Hyper-V virtual machines for client workloads.',
        'Built PowerShell automation for server provisioning and health checks, with CSV/Excel audit reports. It replaced manual per-server checklists across multiple client environments.',
        'Automated bulk NTFS permission setup for client file shares (Access-Based Enumeration, per-client access) with a CSV-driven script validated against a lab test plan, reducing manual configuration errors.',
        'Resolve incidents end to end: AD and DNS faults, Duo MFA on workgroup machines, registry/NTFS permission failures, AV/EDR file-handle conflicts, Outlook profile corruption, and M365 bounces fixed with DKIM and DNS records.',
        'Work with internal engineering teams on VPN, VLAN and firewall issues, and support client go-live activities.',
      ],
    },
  ],

  projects: [
    {
      title: 'Zabbix-Integrated Monitoring Bots',
      problem:
        'Support staff had to open the Zabbix console to check server status, utilisation or active alerts.',
      built: [
        'Chat bots that answer natural-language questions about server status, active users, CPU/memory/disk utilisation and active alerts, using live data from the Zabbix API.',
        'A WhatsApp bot deployed on Windows Server 2019, plus a Microsoft Teams version on Azure Bot Service. Staff get real-time monitoring answers inside the chat tools they already use.',
      ],
      tech: ['Python', 'Flask', 'Twilio', 'Azure Bot Service', 'Bot Framework SDK', 'Zabbix API'],
    },
    {
      title: 'Network Packet Analysis Tool',
      date: 'Apr 2024 – May 2024',
      problem: 'LAN-level weaknesses such as ARP spoofing are hard to see without inspecting raw traffic.',
      built: ['A packet analysis and ARP sniffing tool that uses raw packet capture to detect LAN-level vulnerabilities.'],
      tech: ['Python', 'Scapy', 'Wireshark'],
      link: { label: 'View on GitHub', href: 'https://github.com/Taher-781/Network-Sniffer' },
    },
    {
      title: 'PowerShell Server Automation Suite',
      problem:
        'Provisioning servers and setting up file-share permissions meant working through manual, per-server checklists, which were slow and error-prone.',
      built: [
        'Provisioning and health-check scripts covering software installation, renaming, services, registry, permissions, printers and version audits, with CSV/Excel reports.',
        'A CSV-driven bulk NTFS permission tool for client file shares (Access-Based Enumeration, per-client access), validated against a lab test plan to reduce configuration errors.',
      ],
      tech: ['PowerShell', 'Windows Server', 'NTFS', 'Access-Based Enumeration', 'CSV/Excel reporting'],
    },
  ],

  education: [
    {
      // NOTE: The CV reads "Computer Science and Engineering". If your degree is
      // "Computer Science and Technology", update this line AND the CV PDF.
      degree: 'B.Tech in Computer Science and Engineering',
      school: 'Drs. Kiran and Pallavi Patel Global University',
      location: 'Vadodara, Gujarat',
      start: 'Oct 2021',
      end: 'May 2025',
      grade: 'CGPA 8.87 / 10',
    },
  ],

  certifications: [
    { name: 'Microsoft Azure Certification', issuer: 'Microsoft', status: 'in-progress' },
    { name: 'AWS Cloud Practitioner / Solutions Architect – Associate', issuer: 'Amazon Web Services', status: 'preparing' },
  ],

  contactForm: { provider: 'netlify', name: 'contact' },
};
