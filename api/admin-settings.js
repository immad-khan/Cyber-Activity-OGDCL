// File: api/admin-settings.js
// Manages global site lock, individual activity locks, dynamic module videos & MCQs (Index, Activity 1-4)

import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { pool } from './db.js';
import { requireAdmin } from './admin-auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FALLBACK_FILE = path.resolve(__dirname, '..', 'site-settings-fallback.json');
const TMP_FALLBACK_FILE = path.join(os.tmpdir(), 'site-settings-fallback.json');

const DEFAULT_ACTIVITY_LOCKS = {
  activity_1: false, // Activity 1: Generative AI Awareness
  activity_2: false, // Activity 2: Passwords & MFA
  activity_3: false, // Activity 3: Email Security
  activity_4: false  // Activity 4: QR Code Security (Quishing)
};

const ACTIVITY_MODULE_IDS = new Set(Object.keys(DEFAULT_ACTIVITY_LOCKS));

function validateActivityMcqs(moduleId, mcqs) {
  if (ACTIVITY_MODULE_IDS.has(moduleId) && (!Array.isArray(mcqs) || mcqs.length < 5)) {
    return 'Activity modules require at least 5 questions. Additional questions are allowed and randomized per attempt.';
  }
  return null;
}

const DEFAULT_MODULE_VIDEOS = {
  index: {
    id: 'index',
    name: 'Index',
    title: 'Cybersecurity Awareness Overview',
    desc: 'Master foundational cybersecurity awareness to protect yourself and OGDCL digital assets.',
    sourceType: 'mp4',
    url: 'videos/phishing-awareness.mp4',
    poster: 'videos/phishing-awareness_poster.jpg',
    pageUrl: 'index.html',
    pageName: 'Home / Index Page',
    enabled: true
  },
  activity_1: {
    id: 'activity_1',
    name: 'Activity 1',
    title: 'Generative AI Awareness: Use AI Wisely, Protect Company Information',
    desc: 'Generative AI, Shadow AI, data leakage, approved AI tools, responsible AI use. Main Message: Think Before You Prompt.',
    sourceType: 'mp4',
    url: 'videos/Password_policy.mp4',
    poster: 'videos/Password_policy_poster.jpg',
    pageUrl: 'mfa-week.html',
    pageName: 'Activity 1: Generative AI Awareness'
  },
  activity_2: {
    id: 'activity_2',
    name: 'Activity 2',
    title: 'Passwords & MFA: Strong Passwords & Account Protection',
    desc: 'Strong passwords, passphrases, multifactor authentication (MFA), password managers, and account security. Main Message: Your Password Is Your First Line of Defense.',
    sourceType: 'youtube',
    url: 'https://www.youtube.com/embed/uvKTMgWRPw4?enablejsapi=1&rel=0',
    poster: '',
    pageUrl: 'social-engineering-week.html',
    pageName: 'Activity 2: Passwords & MFA'
  },
  activity_3: {
    id: 'activity_3',
    name: 'Activity 3',
    title: 'Email Security: Phishing & Suspicious Email Defense',
    desc: 'Suspicious emails, fake links, impersonation, malicious attachments, and AI-generated phishing scams. Main Message: Stop. Think. Verify.',
    sourceType: 'mp4',
    url: 'videos/phishing-awareness.mp4',
    poster: 'videos/phishing-awareness_poster.jpg',
    pageUrl: 'phishing-week.html',
    pageName: 'Activity 3: Email Security'
  },
  activity_4: {
    id: 'activity_4',
    name: 'Activity 4',
    title: 'QR Code Security (Quishing): Safe Scanning & Threat Awareness',
    desc: 'Malicious QR codes (quishing), fake login portals, URL verification, safe scanning habits, and incident reporting. Main Message: Check Before You Scan.',
    sourceType: 'youtube',
    url: 'https://www.youtube.com/embed/aAfB0CQOdWQ?enablejsapi=1&rel=0',
    poster: '',
    pageUrl: 'privacy-week.html',
    pageName: 'Activity 4: QR Code Security (Quishing)'
  },
  activity_1_banner: {
    id: 'activity_1_banner', name: 'Activity 1 Banner Video', title: 'Activity 1 Video Briefing',
    desc: 'Watch this video briefing before starting Activity 1.', sourceType: 'mp4', url: '', poster: '',
    pageUrl: 'mfa-week.html', pageName: 'Activity 1: Hero video banner', enabled: false
  },
  activity_2_banner: {
    id: 'activity_2_banner', name: 'Activity 2 Banner Video', title: 'Activity 2 Video Briefing',
    desc: 'Watch this video briefing before starting Activity 2.', sourceType: 'mp4', url: '', poster: '',
    pageUrl: 'social-engineering-week.html', pageName: 'Activity 2: Hero video banner', enabled: false
  },
  activity_3_banner: {
    id: 'activity_3_banner', name: 'Activity 3 Banner Video', title: 'Activity 3 Video Briefing',
    desc: 'Watch this video briefing before starting Activity 3.', sourceType: 'mp4', url: '', poster: '',
    pageUrl: 'phishing-week.html', pageName: 'Activity 3: Hero video banner', enabled: false
  },
  activity_4_banner: {
    id: 'activity_4_banner', name: 'Activity 4 Banner Video', title: 'Activity 4 Video Briefing',
    desc: 'Watch this video briefing before starting Activity 4.', sourceType: 'mp4', url: '', poster: '',
    pageUrl: 'privacy-week.html', pageName: 'Activity 4: Hero video banner', enabled: false
  }
};

const DEFAULT_MODULE_MCQS = {
  index: [
    {
      question: "Which of these makes the strongest password?",
      options: [
        "Password123",
        "mypassword",
        "M7$kL9#pR2@qN8!",
        "123456789"
      ],
      correct: 2,
      explanation: "Complex passwords with mixed characters, symbols, and adequate length are exponentially more secure and virtually impossible to crack through brute force attacks."
    },
    {
      question: "What is the safest way to connect to public Wi-Fi?",
      options: [
        "Connect directly",
        "Use a VPN",
        "Share your hotspot",
        "Disable firewall"
      ],
      correct: 1,
      explanation: "A VPN encrypts your internet traffic, protecting your data from potential eavesdroppers on public networks."
    },
    {
      question: "How often should you update your software?",
      options: [
        "Never",
        "Once a year",
        "When prompted/available",
        "Only when broken"
      ],
      correct: 2,
      explanation: "Regular updates patch security vulnerabilities that hackers could exploit to gain unauthorized access to your system."
    },
    {
      question: "What should you do with suspicious emails?",
      options: [
        "Click all links",
        "Forward to friends",
        "Delete and report",
        "Reply with info"
      ],
      correct: 2,
      explanation: "Deleting suspicious emails and reporting them helps protect you and others from potential phishing attacks."
    },
    {
      question: "What makes two-factor authentication effective?",
      options: [
        "Uses two passwords",
        "Requires something you know + something you have",
        "Takes twice as long",
        "Works on two devices"
      ],
      correct: 1,
      explanation: "2FA combines something you know (password) with something you have (phone/token), making unauthorized access extremely difficult."
    }
  ],
  activity_1: [
    {
      question: "Statement I: A well-known AI tool is approved for work if many people use it. Statement II: Approved Microsoft Copilot may be used through the Company work account, but only for authorized data and tasks. Which statement is correct?",
      options: [
        "Both statements are true.",
        "Only Statement I is true.",
        "Only Statement II is true.",
        "Both statements are false."
      ],
      correct: 2,
      explanation: "Popularity does not make a tool approved, so Statement I is false. Approval covers the specific service, the work account, and the authorized data and tasks. Why the other options tempt: A) Statement II is correct, so people assume Statement I is too. B) Widely-used tools feel approved because everyone uses them. D) Distrust of all AI use makes people reject even the approved Copilot use case."
    },
    {
      question: "Consider the following statements: 1. A prompt, a file upload, and a screenshot can each expose sensitive information. 2. A quick translation or rewrite is safe because it creates no new content. 3. Using a generic example instead of copying the original is the safer approach. Which statements are correct?",
      options: [
        "1 only",
        "1 and 3",
        "2 and 3",
        "1, 2 and 3"
      ],
      correct: 1,
      explanation: "Even a translation or rewrite discloses the text you submit, so Statement 2 is false. Statements 1 and 3 match the guidance on high-risk information. Why the other options tempt: A) Statement 1 is clearly true, so people stop there and miss Statement 3. C) Translation feels harmless because it creates no new content. D) Statement 2 sounds plausible if you only think about creating content, not disclosing the original text."
    },
    {
      question: "Assertion (A): For a briefing, an employee should ask an approved tool for a generic outline and add authorized details later in the Company workspace. Reason (R): A generic prompt does not send Company information to the tool. Choose the correct option.",
      options: [
        "Both A and R are true, and R explains A.",
        "Both A and R are true, but R does not explain A.",
        "A is true, but R is false.",
        "A is false, but R is true."
      ],
      correct: 0,
      explanation: "The generic prompt is the safe route because it shares no Company information. The authorized details stay in approved work systems. Why the other options tempt: B) People think both statements are true but unrelated, missing that the generic prompt is exactly why the approach is safe. C) People doubt R because the prompt still goes to a tool, even though it contains no Company information. D) People assume any AI use for a briefing is wrong, even a generic outline from an approved tool."
    },
    {
      question: "Statement I: Shadow AI means using AI tools or integrations for work without Company approval. Statement II: A browser extension that can read prompts can still be shadow AI, even if the main AI service is approved. Which statement is correct?",
      options: [
        "Only Statement I is true.",
        "Only Statement II is true.",
        "Neither statement is true.",
        "Both statements are true."
      ],
      correct: 3,
      explanation: "Approval applies to a specific service. A separate extension or integration needs its own approval and can access the prompt text. Why the other options tempt: A) The basic definition of shadow AI is familiar, so people miss the extension nuance in Statement II. B) The extension risk stands out, so people overlook the basic definition in Statement I. C) People assume an approved main service automatically approves anything connected to it."
    },
    {
      question: "Consider the following statements: I. Prompt injection uses hidden instructions in content to misdirect an AI tool. II. If an AI tool unexpectedly asks for internal figures while summarizing an external page, the employee should withhold them and check the summary. III. Supplying rounded figures instead of exact ones is an acceptable response. Which statements are correct?",
      options: [
        "I only",
        "I and III",
        "I and II",
        "II and III"
      ],
      correct: 2,
      explanation: "Rounded figures still disclose internal information, so III is false. Statements I and II describe the risk and the right response. Why the other options tempt: A) Prompt injection is the headline concept, so the correct action in Statement II gets overlooked. B) Rounded figures feel anonymized and safe, like a reasonable compromise. D) Withholding exact figures while rounding still feels prudent, but it still discloses internal information."
    },
    {
      question: "Statement I: The 'one in five' shadow AI finding comes from a global study of breached organizations. Statement II: It shows that the Company has a one-in-five chance of a shadow AI breach. Which statement is correct?",
      options: [
        "Only Statement I is true.",
        "Only Statement II is true.",
        "Both statements are true.",
        "Neither statement is true."
      ],
      correct: 0,
      explanation: "The finding describes the organizations in that study. It is not a prediction or a statistic for the Company, which the video states. Why the other options tempt: B) Statistics are often misread as personal risk, and 'one in five' sounds like the Company's own probability. C) The study finding is true, so people assume it must apply to the Company too. D) People distrust the study entirely and reject even the part that is accurately reported."
    },
    {
      question: "Consider the following statements: I. The PKCERT guidance calls for qualified human review of critical AI outputs. II. The Company policy notice says violations may result in disciplinary action. III. PKCERT decides whether disciplinary action applies. Which statements are correct?",
      options: [
        "I only",
        "I and II",
        "I and III",
        "II and III"
      ],
      correct: 1,
      explanation: "PKCERT guidance and Company policy are separate sources. Statement III wrongly gives PKCERT a disciplinary role, and the notice says 'may,' not 'will.' Why the other options tempt: A) The PKCERT review point is memorable, while the Company policy notice is easier to overlook. C) People assume the body issuing guidance also enforces penalties. D) People assume disciplinary consequences must come from PKCERT, missing that Company policy is the source here."
    },
    {
      question: "Assertion (A): Because a public AI tool is blocked on managed devices, using it from a personal phone for work is acceptable. Reason (R): A block covers only the devices and networks it is set up to cover. Choose the correct option.",
      options: [
        "Both A and R are true, and R explains A.",
        "Both A and R are true, but R does not explain A.",
        "A is true, but R is false.",
        "A is false, but R is true."
      ],
      correct: 3,
      explanation: "The reason is true, since a block has limits. The assertion is false, because that technical gap does not make work use on a personal device acceptable. Why the other options tempt: A) The limits of the block are real, so people rationalize the personal-phone workaround as an intended loophole. B) People sense A may be wrong but stay in the 'both true' family of options. C) People equate bypassing a technical block with acceptable use and deny the block-scope point in R."
    },
    {
      question: "Consider the following statements about a suspected disclosure: I. The employee should report on suspicion, without waiting for confirmation. II. Deleting the chat confirms the provider removed the information. III. The report should give the tool, account, time, and type of data, without resending the material. Which statements are correct?",
      options: [
        "I only",
        "I and II",
        "I and III",
        "II and III"
      ],
      correct: 2,
      explanation: "Deleting a chat does not confirm the information is gone, so II is false. Statements I and III reflect the 'Stop, Report, Explain' steps. Why the other options tempt: A) 'Report on suspicion' is the headline step, so the reporting details in Statement III are missed. B) Deleting the chat feels like cleanup and remediation. D) A tidy report plus deletion feels complete, even though deletion confirms nothing about provider-side removal."
    },
    {
      question: "Consider the following statements about the recommended safeguards: I. They are recommendations, not confirmation that the controls are already deployed. II. A pilot with dummy data should show what works, what is blocked, and what can be investigated. III. Blocking one restricted test file alone proves the safeguards are ready for wider rollout. Which statements are correct?",
      options: [
        "I and II",
        "II and III",
        "I and III",
        "I, II and III"
      ],
      correct: 0,
      explanation: "One blocked file proves only one safeguard, so III is false. A readiness check covers approved use, blocked paths, and investigation. Why the other options tempt: B) A successful blocking test sounds like proof of readiness. C) People remember the 'recommendations, not deployed' caveat but still overgeneralize from the single blocked file. D) Each statement contains a plausible element, and 'all correct' is a common pattern people default to."
    }
  ],
  activity_2: [
    {
      question: "What primary security vulnerability is introduced when an employee reuses a single password across personal and enterprise accounts?",
      options: [
        "It causes corporate single sign-on (SSO) authentication servers to automatically lock out active sessions.",
        "A credential breach at a single third-party site can grant unauthorized access to core corporate systems, such as work email.",
        "It prevents password management tools from issuing multi-factor authentication tokens.",
        "It forces local endpoint network adapters to downgrade transport encryption protocols."
      ],
      correct: 1,
      explanation: "Reusing passwords across systems creates a cross-account security risk; a compromise or data leak at one external site provides attackers with credentials that can open work email and other enterprise accounts."
    },
    {
      question: "What is the recommended minimum character length and structure for constructing a secure, memorable passphrase?",
      options: [
        "Minimum of 8 characters combining upper and lower case letters, numbers, and special symbols.",
        "Minimum of 12 characters incorporating personal identifiers such as birth dates or family names.",
        "Minimum of 16 characters, ideally constructed using 5 to 7 randomly chosen, unrelated words.",
        "Minimum of 20 characters consisting exclusively of auto-generated hexadecimal strings refreshed weekly."
      ],
      correct: 2,
      explanation: "Standard password construction rules advise aiming for at least 16 characters while avoiding names, birthdays, and predictable patterns. Combining 5 to 7 random, unrelated words creates a strong, memorable passphrase."
    },
    {
      question: "What is the approved procedure for creating, storing, and applying distinct credentials across multiple enterprise applications?",
      options: [
        "Document passphrases in a password-protected local spreadsheet saved to the desktop.",
        "Maintain a record of logins within an internal encrypted team chat thread.",
        "Utilize an approved password manager to generate, store, and auto-fill a unique random password for each account.",
        "Record credentials in a physical notebook stored inside a locked office drawer."
      ],
      correct: 2,
      explanation: "Employees should rely on an approved password manager to automatically handle password creation, secure storage, and form filling for every separate account."
    },
    {
      question: "An individual claiming to represent internal IT support contacts an employee and requests their account password to resolve an active system error. What action should be taken?",
      options: [
        "Disclose the credential only after confirming the requester's employee ID and title.",
        "Refuse to share the password under any circumstances, maintaining strict credential privacy.",
        "Provide a temporary passphrase and update it immediately after support closes the ticket.",
        "Transmit the password via an internal encrypted chat channel rather than speaking it aloud."
      ],
      correct: 1,
      explanation: "Passwords must be treated like personal keys and must never be disclosed to anyone, including individuals claiming to be from tech support."
    },
    {
      question: "An urgent notification asserts that an account password will expire today and provides an embedded link to reset it. What is the proper verification procedure prior to taking action?",
      options: [
        "Click the embedded link immediately to avoid automatic account suspension.",
        "Forward the message to department colleagues to check if others received the notice.",
        "Skip clicking the embedded link and check the account status directly using the official app or a trusted bookmark.",
        "Reply directly to the sender requesting a digital certificate verification."
      ],
      correct: 2,
      explanation: "When receiving urgent email alerts regarding password changes or expiration, employees should pause before clicking links and instead verify account status directly via the official application or a trusted bookmark."
    },
    {
      question: "What is the core security rule governing multi-factor authentication (MFA) verification codes sent to an employee's mobile device?",
      options: [
        "Verification codes may be shared with system administrators during remote diagnostics.",
        "Verification codes must be kept strictly private and never shared with anyone.",
        "Verification codes may be posted in restricted operational channels for compliance logging.",
        "Verification codes should be recorded in a central tracking sheet alongside login IDs."
      ],
      correct: 1,
      explanation: "Multi-factor authentication adds an essential second verification layer during sign-in, and generated verification codes must remain private under all circumstances."
    },
    {
      question: "An employee receives an unexpected multi-factor authentication (MFA) prompt on their mobile phone without having initiated a sign-in session. How should this prompt be handled?",
      options: [
        "Approve the push request if the notification displays a local corporate IP range.",
        "Approve the prompt after repeated notifications arrive in order to stop the alert spam.",
        "Deny the sign-in request immediately and report the prompt to the security team.",
        "Ignore the prompt and allow the authentication session to time out passively."
      ],
      correct: 2,
      explanation: "If an unprompted authentication notification appears, the user must deny the request immediately and report it to the security team. Alerts should never be approved simply to make repeated notifications stop."
    },
    {
      question: "If an employee inadvertently enters their password on an unverified or suspicious web page, what immediate remediation steps are required?",
      options: [
        "Clear local browser cache and attempt to log in again on the same page to test for redirect anomalies.",
        "Report the incident immediately through official support channels and change the password across all accounts where it was used, operating from a trusted device.",
        "Wait for the security operations center (SOC) to send an automated credential reset ticket.",
        "Modify the password on the suspicious web page to a complex 16-character string."
      ],
      correct: 1,
      explanation: "Upon realizing credentials were submitted on a suspicious page, the user must immediately report the compromise through official support channels and update the password across all impacted accounts using a trusted device."
    },
    {
      question: "Which of the following locations is explicitly identified as an unsecure storage method that employees must avoid?",
      options: [
        "An enterprise-approved digital password manager vault.",
        "An encrypted single sign-on (SSO) credential store.",
        "Workplace chats, digital spreadsheets, and physical sticky notes.",
        "A zero-knowledge hardware authentication key."
      ],
      correct: 2,
      explanation: "Passwords must be kept out of informal communication channels, spreadsheets, and physical sticky notes to prevent credential exposure."
    },
    {
      question: "How does individual employee compliance with password uniqueness and multi-factor authentication impact broader organizational resilience?",
      options: [
        "It removes the operational need for network firewalls and endpoint security agents.",
        "Securing individual accounts prevents initial access entry points, directly protecting colleagues and the overall organization.",
        "It automatically enforces end-to-end encryption across all outbound corporate emails.",
        "It optimizes database indexing performance during peak login hours."
      ],
      correct: 1,
      explanation: "Maintaining account protection by eliminating password reuse and enabling multi-factor authentication directly safeguards colleagues and the entire organizational infrastructure."
    }
  ],
  activity_3: [
    {
      question: "An email arriving from a familiar supplier requests urgent updating of payment details to a new bank account. What is the mandatory verification protocol required to prevent Business Email Compromise (BEC)?",
      options: [
        "Reply directly to the email thread to request written confirmation of the bank account change.",
        "Place a phone call to the supplier using a trusted phone number already on record rather than contacting details listed in the email.",
        "Process the payment immediately if the email thread contains historical conversation context.",
        "Forward the email to internal colleagues to verify if other departments received the same notice."
      ],
      correct: 1,
      explanation: "In Business Email Compromise (BEC) schemes, threat actors impersonate trusted entities to divert corporate funds or extract confidential data. To verify bank account changes or modified invoice details, employees must contact the supplier using an established, trusted phone number from existing records rather than replying to the email message."
    },
    {
      question: "An urgent IT notification states that an employee mailbox will close in 10 minutes unless action is taken. During sender detail inspection, what specific anomaly signals a spoofed email address?",
      options: [
        "The email header utilizes an unexpected TLS encryption algorithm.",
        "A visual character substitution occurs in the address string, such as a numerical zero replacing the letter 'O'.",
        "The email message is routed through an internal gateway proxy server.",
        "The message contains an embedded calendar invite without a meeting room assigned."
      ],
      correct: 1,
      explanation: "Creating artificial urgency, such as claiming a mailbox will shut down in 10 minutes, is a standard psychological pressure tactic used in phishing attacks. Expanding the sender's details often exposes domain spoofing techniques, such as substituting the letter 'O' with a numerical zero."
    },
    {
      question: "When reviewing a suspicious email containing an embedded action button, what procedure should be used to verify the destination before interacting with the link?",
      options: [
        "Click the link using a private browsing window to isolate session cookies.",
        "Hover over the link without clicking to preview the destination URL, and navigate independently using official apps or trusted bookmarks.",
        "Copy the link into a search engine to verify domain popularity scores.",
        "Right-click the link to download the landing page HTML locally for offline analysis."
      ],
      correct: 1,
      explanation: "Hovering over a link on a desktop computer previews its true destination web address without opening it. If the destination is unexpected or suspicious, users should avoid clicking and instead access the service through an official application or a trusted bookmark."
    },
    {
      question: "An email from a known colleague contains an unexpected document attachment that prompts the user to 'Enable Macros' to view the file contents. What is the proper security response?",
      options: [
        "Enable macros if the sender's email address matches the internal domain directory.",
        "Confirm the file out-of-band with the sender before opening, and strictly refuse to enable document macros.",
        "Open the document in read-only mode to prevent script execution.",
        "Forward the file to external personal email accounts to bypass desktop security filters."
      ],
      correct: 1,
      explanation: "Because legitimate user accounts can be compromised, unexpected file attachments must be verified with the sender through a separate communication channel before opening. Furthermore, users must never enable macros simply because a document requests it."
    },
    {
      question: "While accessing a shared online document, an application prompt requests permission to access the user's entire mailbox. What compliance action must be taken?",
      options: [
        "Grant temporary permission and revoke it after reviewing the document.",
        "Stop immediately, withhold permission, and consult the security team to evaluate the scope of access requested.",
        "Approve the request if the document was shared by a senior manager.",
        "Create a secondary inbox alias to bypass authorization checks."
      ],
      correct: 1,
      explanation: "Third-party integrations or shared document prompts asking for broad access to an entire mailbox present a severe data security risk. Users must stop before granting permission and verify the request with the security team whenever an application asks for unnecessary privileges."
    },
    {
      question: "Prior to transmitting a confidential report, what verification steps must be performed to mitigate risks associated with email address autocomplete and accidental disclosure?",
      options: [
        "Verify the full recipient address, attachment contents, and thread history, utilizing approved secure channels for distribution.",
        "Convert all attached files into password-protected ZIP archives sent via standard unencrypted email.",
        "Add all internal contacts to the 'CC' field to maintain operational transparency.",
        "Use personal webmail accounts when transmitting files outside peak business hours."
      ],
      correct: 0,
      explanation: "Autocomplete features can accidentally select unintended recipients with similar names. Before sending sensitive data, employees must verify the full email address, double-check attached files, inspect prior thread messages, and utilize approved secure sharing channels."
    },
    {
      question: "When issuing a routine group communication where recipient email addresses must remain private from one another, which distribution protocol is required?",
      options: [
        "Place all recipient addresses in the 'CC' (Carbon Copy) field.",
        "Place all recipient addresses in the 'BCC' (Blind Carbon Copy) field.",
        "Include recipient addresses within the body text of the message.",
        "Send individual plain-text emails using manual copy-paste sequences."
      ],
      correct: 1,
      explanation: "To preserve recipient privacy during routine group notices, organizational policy mandates using the blind carbon copy (BCC) field so that individual email addresses remain hidden from the rest of the group."
    },
    {
      question: "Upon identifying a suspected phishing email in an enterprise inbox, what is the correct handling procedure?",
      options: [
        "Reply to the sender demanding removal from their mailing list.",
        "Forward the email to internal team members to warn them of the active threat.",
        "Utilize the designated workplace reporting button or official security channels, avoiding any replies or internal forwarding.",
        "Print the email headers and file a physical incident log with facility management."
      ],
      correct: 2,
      explanation: "Suspected phishing emails should be reported using the organization's dedicated workplace reporting button or by contacting the security team through official channels. Employees must avoid replying to the sender or forwarding the malicious email to colleagues."
    },
    {
      question: "If an employee inadvertently enters their network password on a malicious landing page, which set of technical remediation actions must be executed immediately?",
      options: [
        "Clear local browser cookies and restart the physical workstation.",
        "Report the incident immediately, change the password from a trusted device, request session revocation, and inspect for unfamiliar inbox forwarding rules.",
        "Rescan the destination URL using mobile devices to collect telemetry data.",
        "Wait 24 hours to monitor whether unexpected outbound messages are generated."
      ],
      correct: 1,
      explanation: "Following an accidental credential disclosure, the employee must immediately report the event. Required technical containment steps include changing the password from a trusted device, requesting support to revoke active sessions, and auditing the account for unauthorized email forwarding rules."
    },
    {
      question: "A manager sends an urgent email requesting that sensitive employee records be sent immediately to their personal webmail address. What is the mandatory operational response?",
      options: [
        "Send the file immediately to avoid delaying business operations, noting the manager's authority.",
        "Hold the file, verify the request by calling the manager via the official staff directory, and report the suspicious inquiry.",
        "Compress the employee records into an unencrypted archive and attach them to a reply.",
        "Upload the records to a public cloud storage link and share the link with the personal address."
      ],
      correct: 1,
      explanation: "Requests to send sensitive internal records to a personal email address, especially under urgent conditions, are key indicators of executive impersonation. Employees must withhold the requested files, contact the manager directly using the corporate staff directory to confirm, and report the suspicious inquiry."
    }
  ],
  activity_4: [
    {
      question: "In enterprise messaging and mobile environments, scanning QR codes can serve both security functions and malicious vectors. What key operational characteristic distinguishes a legitimate QR-based security check from a 'quishing' (QR phishing) attack?",
      options: [
        "Quishing directs the user from an unverified code to a fraudulent sign-in page, whereas legitimate verification uses a trusted contact's code to validate an encrypted conversation channel.",
        "Legitimate verification forces an automatic download of system patch files, while quishing requires manual input of multi-factor hardware tokens.",
        "Quishing relies exclusively on physical adhesive overlays, whereas legitimate cryptographic verification occurs only via desktop browser sessions.",
        "Legitimate security QR codes automatically bypass standard domain preview screens on mobile endpoints."
      ],
      correct: 0,
      explanation: "Messaging platforms allow users to scan a trusted contact's security code to verify encrypted conversations. Quishing specifically occurs when a barcode from an unknown or unverified source redirects the target to a fake sign-in interface designed to harvest credentials."
    },
    {
      question: "Prior to initiating a connection or opening a web link from a QR code, security baseline protocols require employees to execute a mandatory pre-execution check. Which set of actions constitutes the standard three-step verification process?",
      options: [
        "Conduct a WHOIS domain query, check physical sticker thickness, and run an endpoint anti-malware scan.",
        "Verify the identity of the code provider, preview the target web address, and scan using the native camera or an enterprise-approved scanner.",
        "Submit a ticket to the Security Operations Center (SOC), verify SSL certificate authority details, and clear browser cookies.",
        "Authenticate via an enterprise PIN, disable local JavaScript, and ping the destination server IP."
      ],
      correct: 1,
      explanation: "The established three-step pre-execution procedure requires: (1) checking who provided the code, (2) previewing the web address before opening the link, and (3) using native smartphone cameras or approved scanning software."
    },
    {
      question: "Social engineering threat models highlight several distinct exploitation scenarios leveraging QR codes. In a scenario involving unauthorized login authorization codes, what specific access compromise occurs if a user scans a stranger's login QR code?",
      options: [
        "Permanent administrative lockout of the mobile device's camera hardware.",
        "Unauthorized adversary access to the victim's personal or workplace messages.",
        "Silent exfiltration of local network gateway routing tables.",
        "Direct injection of unauthorized root certificates into system memory."
      ],
      correct: 1,
      explanation: "Among primary quishing threat vectors (such as fake payment stickers, fraudulent parcel notices, and email phishing), scanning a stranger's login-authorization code specifically enables the attacker to gain unauthorized access to the victim's messages."
    },
    {
      question: "During a physical site inspection, an employee detects a physical QR code on signage or infrastructure that appears to be an adhesive sticker placed over original print. What is the required protocol for handling suspect physical overlays?",
      options: [
        "Carefully peel back the top sticker to inspect and scan the original underlying matrix code.",
        "Scan the code using sandbox isolation to inspect parameters embedded in the destination URL.",
        "Refrain from scanning the code and immediately report the suspicious sticker to location management.",
        "Apply an opaque blank label over the sticker and perform a test payment scan to confirm fraud."
      ],
      correct: 2,
      explanation: "Malicious actors frequently place fraudulent sticker overlays directly over legitimate QR codes on physical signage. Employees should skip scanning suspicious physical overlays entirely and report the anomaly directly to site or facility management."
    },
    {
      question: "Security awareness often emphasizes visual indicators in web browsers. Why is the presence of a browser padlock icon (HTTPS indicator) insufficient proof that a QR code destination page is safe?",
      options: [
        "Mobile browsers suppress padlock icons during QR code link previews.",
        "A padlock icon indicates transport encryption but does not prove that a website is authentic or benign.",
        "Padlock icons only indicate that the local mobile device firmware is fully updated.",
        "Phishing landing pages are technically restricted from obtaining standard SSL/TLS connection indicators."
      ],
      correct: 1,
      explanation: "A padlock icon alone does not prove that a destination website is genuine. Attackers routinely implement valid TLS encryption on malicious or fake sign-in sites to create a false sense of security."
    },
    {
      question: "When navigating to an unverified web page after scanning a QR code, which specific sensitive assets must NEVER be submitted under any circumstances?",
      options: [
        "Workstation hostnames, operating system build numbers, and public IP ranges.",
        "Passwords, Personal Identification Numbers (PINs), or one-time authentication codes.",
        "Corporate email domains, department titles, and office extension numbers.",
        "Mobile browser user-agent strings and screen orientation metrics."
      ],
      correct: 1,
      explanation: "Essential credential safety rules strictly prohibit entering a password, a PIN, or a one-time authentication code on any unfamiliar or unverified landing page."
    },
    {
      question: "Security analysts monitor several red flags when triaging suspected quishing attempts. Which group of indicators explicitly signals a high probability of a fraudulent QR code or communication?",
      options: [
        "Standard HTTPS formatting, digital screen rendering, and 30-day response windows.",
        "Physical sticker layering, misspelled or shortened URLs, and language pressuring immediate action.",
        "High-density matrix patterns, vector logo integration, and multi-factor prompts.",
        "Monochrome styling, absence of third-party branding, and standard domain naming conventions."
      ],
      correct: 1,
      explanation: "Key warning signs of quishing include: (1) physical sticker overlays ('one sticker covering another'), (2) misspelled or shortened web addresses, and (3) messages that create artificial urgency or pressure the victim to act immediately."
    },
    {
      question: "Before completing any point-of-sale or peer-to-peer transaction initiated via a QR code, which two parameters must be explicitly verified within the payment application?",
      options: [
        "The merchant's registered tax ID and the destination server IP.",
        "The recipient's confirmed name and the exact payment amount.",
        "The payment gateway's SSL certificate serial number and session token lifetime.",
        "The device MAC address and bank routing number."
      ],
      correct: 1,
      explanation: "To prevent fraudulent redirection of funds to unauthorized accounts, users must manually confirm both the recipient's name and the exact transaction amount directly inside the payment app before authorizing payment."
    },
    {
      question: "An employee inadvertently scans a malicious QR code and enters corporate account credentials on a fake sign-in page. What is the immediate containment step required for credential compromise?",
      options: [
        "Reboot the mobile endpoint and re-enter credentials on the corporate portal to override the session.",
        "Close the malicious page immediately, avoid downloading any files, and change the password from a trusted device.",
        "Rescan the QR code to capture request-header logs for internal forensics.",
        "Clear local application cache and wait 24 hours before logging back in."
      ],
      correct: 1,
      explanation: "Following an accidental credential submission on a malicious page, the immediate mitigation protocol is to close the page, refrain from downloading or installing anything, and change the compromised password immediately from an uncompromised, trusted device."
    },
    {
      question: "In the event that an employee scans a fraudulent QR code and determines that financial assets or sensitive organizational data are actively at risk, what immediate three-part incident response sequence should be executed?",
      options: [
        "Factory reset the mobile device, contact local law enforcement, and file a public domain dispute.",
        "Call the financial institution immediately, report the incident to the internal security team, and preserve a screenshot if safe.",
        "Purge browser history, change home Wi-Fi credentials, and notify external vendors.",
        "Disable the endpoint's cellular SIM card, post an advisory on internal chat channels, and submit a ticket to HR."
      ],
      correct: 1,
      explanation: "If monetary assets or sensitive corporate data are exposed during a quishing attack, the required incident response steps are: (1) contact your bank/financial institution immediately, (2) report the breach to your internal security team, and (3) retain a screenshot of the incident if safe to do so."
    }
  ]
};

// In-memory cache for ultra-fast page loads (<1ms)
let cachedSettings = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5000;


function mergeModuleVideos(savedVideos) {
  const result = {};
  for (const [key, def] of Object.entries(DEFAULT_MODULE_VIDEOS)) {
    result[key] = { ...def, ...(savedVideos?.[key] || {}) };
  }
  return result;
}

// Read settings from local fallback JSON file (with /tmp support for serverless like Vercel)
function readFallbackFile() {
  // Prefer the most recently written copy. On read-only/serverless hosts the
  // writable temp copy can be newer than the bundled file after an admin save.
  const candidates = [FALLBACK_FILE, TMP_FALLBACK_FILE]
    .filter((file) => fs.existsSync(file))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  for (const file of candidates) {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      return {
        locked: data.locked ?? false,
        activityLocks: { ...DEFAULT_ACTIVITY_LOCKS, ...(data.activityLocks || {}) },
        moduleVideos: mergeModuleVideos(data.moduleVideos),
        moduleMcqs: { ...DEFAULT_MODULE_MCQS, ...(data.moduleMcqs || {}) }
      };
    } catch (e) {
      console.warn(`⚠️ Could not read settings fallback file ${file}:`, e.message);
    }
  }
  return {
    locked: false,
    activityLocks: { ...DEFAULT_ACTIVITY_LOCKS },
    moduleVideos: { ...DEFAULT_MODULE_VIDEOS },
    moduleMcqs: { ...DEFAULT_MODULE_MCQS }
  };
}

// Write settings to local fallback JSON file
function writeFallbackFile(data) {
  const jsonStr = JSON.stringify(data, null, 2);
  let wrote = false;
  try {
    fs.writeFileSync(FALLBACK_FILE, jsonStr, 'utf-8');
    wrote = true;
  } catch (e) {
    // Expected on read-only serverless filesystems (e.g. Vercel)
  }
  try {
    fs.writeFileSync(TMP_FALLBACK_FILE, jsonStr, 'utf-8');
    wrote = true;
  } catch (e) {
    // Ignore /tmp write errors
  }
  if (!wrote) {
    console.warn('⚠️ Could not write settings fallback file to disk or tmp');
  }
}

let isTableInitialized = false;
let isDbReachable = true;
let lastDbFailure = 0;
const DB_RETRY_INTERVAL_MS = 60000; // Only retry connecting once every 60 seconds

function shouldAttemptDb() {
  if (!isDbReachable && (Date.now() - lastDbFailure < DB_RETRY_INTERVAL_MS)) {
    return false;
  }
  return true;
}

function markDbFailed(err) {
  isDbReachable = false;
  lastDbFailure = Date.now();
  console.warn('⚠️ [Settings] Database unavailable, using file fallback:', err?.message || 'Connection failed');
}

async function ensureTableOnce() {
  if (isTableInitialized || !shouldAttemptDb()) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS site_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Seed default global lock state if not present
    await pool.query(`
      INSERT INTO site_settings (key, value)
      VALUES ('site_locked', 'false')
      ON CONFLICT (key) DO NOTHING
    `);

    // Seed default per-activity locks if not present
    await pool.query(`
      INSERT INTO site_settings (key, value)
      VALUES ('activity_locks', $1)
      ON CONFLICT (key) DO NOTHING
    `, [JSON.stringify(DEFAULT_ACTIVITY_LOCKS)]);

    // Seed default module videos if not present
    await pool.query(`
      INSERT INTO site_settings (key, value)
      VALUES ('module_videos', $1)
      ON CONFLICT (key) DO NOTHING
    `, [JSON.stringify(DEFAULT_MODULE_VIDEOS)]);

    // Seed default module mcqs if not present
    await pool.query(`
      INSERT INTO site_settings (key, value)
      VALUES ('module_mcqs', $1)
      ON CONFLICT (key) DO NOTHING
    `, [JSON.stringify(DEFAULT_MODULE_MCQS)]);

    isTableInitialized = true;
    isDbReachable = true;
  } catch (err) {
    markDbFailed(err);
  }
}

// Kick off initialization once in background
ensureTableOnce();

async function saveDbSetting(key, value) {
  if (!isDbReachable) return;
  try {
    await pool.query(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [key, value]
    );
  } catch (e) {
    markDbFailed(e);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const now = Date.now();
      // Serve from cache if fresh (<1ms response)
      if (cachedSettings && (now - cacheTimestamp < CACHE_TTL_MS)) {
        return res.status(200).json(cachedSettings);
      }

      let globalLocked = false;
      let activityLocks = { ...DEFAULT_ACTIVITY_LOCKS };
      let moduleVideos = { ...DEFAULT_MODULE_VIDEOS };
      let moduleMcqs = { ...DEFAULT_MODULE_MCQS };
      let dbLoaded = false;

      if (shouldAttemptDb()) {
        try {
          await ensureTableOnce();
          const result = await pool.query(
            "SELECT key, value FROM site_settings WHERE key IN ('site_locked', 'activity_locks', 'module_videos', 'module_mcqs')"
          );

          result.rows.forEach(row => {
            if (row.key === 'site_locked') {
              globalLocked = row.value === 'true';
            } else if (row.key === 'activity_locks') {
              try {
                activityLocks = { ...DEFAULT_ACTIVITY_LOCKS, ...JSON.parse(row.value) };
              } catch (e) {
                console.warn('Error parsing activity_locks json', e);
              }
            } else if (row.key === 'module_videos') {
              try {
                moduleVideos = mergeModuleVideos(JSON.parse(row.value));
              } catch (e) {
                console.warn('Error parsing module_videos json', e);
              }
            } else if (row.key === 'module_mcqs') {
              try {
                moduleMcqs = { ...DEFAULT_MODULE_MCQS, ...JSON.parse(row.value) };
              } catch (e) {
                console.warn('Error parsing module_mcqs json', e);
              }
            }
          });
          dbLoaded = true;
          isDbReachable = true;
        } catch (dbErr) {
          markDbFailed(dbErr);
        }
      }

      if (!dbLoaded) {
        // Database not reachable, use fallback file
        const fb = readFallbackFile();
        globalLocked = fb.locked ?? false;
        activityLocks = { ...DEFAULT_ACTIVITY_LOCKS, ...(fb.activityLocks || {}) };
        moduleVideos = fb.moduleVideos || { ...DEFAULT_MODULE_VIDEOS };
        moduleMcqs = { ...DEFAULT_MODULE_MCQS, ...(fb.moduleMcqs || {}) };
      }

      cachedSettings = {
        success: true,
        locked: globalLocked,
        activityLocks,
        moduleVideos,
        moduleMcqs
      };
      cacheTimestamp = now;

      // Keep fallback file in sync
      if (dbLoaded) {
        writeFallbackFile({ locked: globalLocked, activityLocks, moduleVideos, moduleMcqs });
      }

      return res.status(200).json(cachedSettings);
    }

    if (req.method === 'POST') {
      if (!requireAdmin(req, res)) return;

      const body = req.body || {};
      const fb = readFallbackFile();
      let curGlobal = fb.locked ?? false;
      let curActivityLocks = { ...DEFAULT_ACTIVITY_LOCKS, ...(fb.activityLocks || {}) };
      let curModuleVideos = fb.moduleVideos || { ...DEFAULT_MODULE_VIDEOS };
      let curModuleMcqs = { ...DEFAULT_MODULE_MCQS, ...(fb.moduleMcqs || {}) };

      // Load latest values from database if available
      if (shouldAttemptDb()) {
        try {
          await ensureTableOnce();
          const result = await pool.query(
            "SELECT key, value FROM site_settings WHERE key IN ('site_locked', 'activity_locks', 'module_videos', 'module_mcqs')"
          );
          result.rows.forEach(row => {
            if (row.key === 'site_locked') curGlobal = row.value === 'true';
            else if (row.key === 'activity_locks') {
              try { curActivityLocks = { ...DEFAULT_ACTIVITY_LOCKS, ...JSON.parse(row.value) }; } catch (e) {}
            } else if (row.key === 'module_videos') {
              try { curModuleVideos = mergeModuleVideos(JSON.parse(row.value)); } catch (e) {}
            } else if (row.key === 'module_mcqs') {
              try { curModuleMcqs = { ...DEFAULT_MODULE_MCQS, ...JSON.parse(row.value) }; } catch (e) {}
            }
          });
          isDbReachable = true;
        } catch (dbErr) {
          markDbFailed(dbErr);
        }
      }

      // 1. Update Global Lock if provided
      if (typeof body.locked === 'boolean') {
        curGlobal = body.locked;
        await saveDbSetting('site_locked', curGlobal.toString());
      }

      // 2. Update Specific Activity Lock if provided: { activityId: 'activity_1', activityLocked: true/false }
      if (body.activityId && typeof body.activityLocked === 'boolean') {
        curActivityLocks[body.activityId] = body.activityLocked;
        await saveDbSetting('activity_locks', JSON.stringify(curActivityLocks));
      }

      // 3. Bulk Activity Locks if provided: { activityLocks: { activity_1: true, ... } }
      if (body.activityLocks && typeof body.activityLocks === 'object') {
        curActivityLocks = { ...curActivityLocks, ...body.activityLocks };
        await saveDbSetting('activity_locks', JSON.stringify(curActivityLocks));
      }

      // 4. Update Specific Module Video: { moduleId: 'index' | 'activity_1'..4, video: { ... } }
      if (body.moduleId && body.video && typeof body.video === 'object') {
        const modKey = body.moduleId;
        curModuleVideos[modKey] = {
          ...(curModuleVideos[modKey] || DEFAULT_MODULE_VIDEOS[modKey] || {}),
          ...body.video,
          id: modKey,
          updatedAt: new Date().toISOString()
        };
        await saveDbSetting('module_videos', JSON.stringify(curModuleVideos));
      }

      // 5. Bulk Module Videos if provided: { moduleVideos: { index: {...}, ... } }
      if (body.moduleVideos && typeof body.moduleVideos === 'object') {
        curModuleVideos = { ...curModuleVideos, ...body.moduleVideos };
        await saveDbSetting('module_videos', JSON.stringify(curModuleVideos));
      }

      // 6b. Delete / Clear Module Video if requested: { deleteModuleVideo: 'activity_1' }
      if (body.deleteModuleVideo && (curModuleVideos[body.deleteModuleVideo] || DEFAULT_MODULE_VIDEOS[body.deleteModuleVideo])) {
        const modKey = body.deleteModuleVideo;
        curModuleVideos[modKey] = {
          ...(curModuleVideos[modKey] || DEFAULT_MODULE_VIDEOS[modKey] || {}),
          url: '',
          poster: '',
          sourceType: 'mp4',
          updatedAt: new Date().toISOString()
        };
        await saveDbSetting('module_videos', JSON.stringify(curModuleVideos));
      }

      // 7. Update Specific Module MCQs: { moduleId: 'index' | 'activity_1'..4, mcqs: [ ... ] }
      if (body.moduleId && Array.isArray(body.mcqs)) {
        const validationError = validateActivityMcqs(body.moduleId, body.mcqs);
        if (validationError) {
          return res.status(400).json({ success: false, error: validationError });
        }
        const modKey = body.moduleId;
        curModuleMcqs[modKey] = body.mcqs.map((q, idx) => ({
          question: String(q.question || `Question ${idx + 1}`).trim(),
          options: Array.isArray(q.options) && q.options.length ? q.options.map(o => String(o).trim()) : ["Option 1", "Option 2", "Option 3", "Option 4"],
          correct: Number(q.correct) >= 0 ? Number(q.correct) : 0,
          explanation: String(q.explanation || "").trim()
        }));
        await saveDbSetting('module_mcqs', JSON.stringify(curModuleMcqs));
      }

      // 8. Bulk Module MCQs if provided: { moduleMcqs: { index: [...], ... } }
      if (body.moduleMcqs && typeof body.moduleMcqs === 'object') {
        for (const [modKey, mcqs] of Object.entries(body.moduleMcqs)) {
          const validationError = validateActivityMcqs(modKey, mcqs);
          if (validationError) {
            return res.status(400).json({ success: false, error: validationError });
          }
        }
        curModuleMcqs = { ...curModuleMcqs, ...body.moduleMcqs };
        await saveDbSetting('module_mcqs', JSON.stringify(curModuleMcqs));
      }

      // Always write to fallback file
      writeFallbackFile({
        locked: curGlobal,
        activityLocks: curActivityLocks,
        moduleVideos: curModuleVideos,
        moduleMcqs: curModuleMcqs
      });

      // Update in-memory cache immediately
      cachedSettings = {
        success: true,
        locked: curGlobal,
        activityLocks: curActivityLocks,
        moduleVideos: curModuleVideos,
        moduleMcqs: curModuleMcqs
      };
      cacheTimestamp = Date.now();

      return res.status(200).json(cachedSettings);
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });

  } catch (error) {
    console.error('admin-settings error:', error);
    const fb = readFallbackFile();
    return res.status(200).json({
      success: true,
      locked: fb.locked ?? false,
      activityLocks: fb.activityLocks || DEFAULT_ACTIVITY_LOCKS,
      moduleVideos: fb.moduleVideos || DEFAULT_MODULE_VIDEOS,
      moduleMcqs: fb.moduleMcqs || DEFAULT_MODULE_MCQS,
      warning: 'Served from resilient storage'
    });
  }
}
