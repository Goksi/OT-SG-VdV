# Privacy Policy — Stari grad - Vrata do Vrata

**Effective date:** 25 November 2026
**Last updated:** 25 November 2026

This Privacy Policy explains how personal data is processed in **Stari grad - Vrata do Vrata** (in Serbian
"Стари град - Врата до врата", short name "ВдВ Стари град"), the web application available at https://vdv.goksi.tech,
including its installable app version (the "Service").

It applies to two groups of people:

- **Users**: coordinators and administrators who sign in to the Service with a Google account, and anyone who
  attempts to sign in; and
- **Activists**: people who take part in the door-to-door campaign and whose data coordinators record in the
  Service. Activists do not sign in to the Service.

We process personal data in accordance with the Law on Personal Data Protection of the Republic of Serbia
(*Закон о заштити података о личности*, "Службени гласник РС", бр. 87/2018, the "ZZPL") and, where it applies, the
EU General Data Protection Regulation (GDPR).

---

## 1. Who is responsible for your data

The controller of personal data processed in the Service is:

Opštinski tim Stari grad ("Општински тим Стари град" / "Municipal team Stari grad"), an informal group without
separate legal personality
Hilandarska 24, Belgrade, Serbia
Email: vlekic2002@gmail.com

We have not appointed a data protection officer. For any question about this policy or your data, write to the email
address above.

## 2. Summary

- We collect only what is needed to organise the campaign: for Users, the basic Google profile; for Activists, contact
  details and campaign-related information.
- We do **not** use analytics, advertising, tracking pixels or marketing cookies, and we do **not** sell, rent or share
  data for marketing.
- The Service is hosted on our own server in Belgrade. The only outside companies involved are Google (sign-in) and
  Cloudflare (which carries the encrypted connection between your browser and our server). Neither of them stores the
  campaign data kept in the Service.
- Only approved coordinators and administrators can see Activist Data.

## 3. Data about Users

### 3.1 What we collect

When you sign in with Google, Google sends us a signed confirmation of your identity, from which we store:

| Data | Source | Notes |
|------|--------|-------|
| Google account identifier (a number Google assigns to your account) | Google | Used to recognise you at each sign-in |
| Email address | Google | Used to identify your account and to contact you about it |
| Name | Google | If Google does not provide one, we use the part of your email address before "@" |
| Role (coordinator / administrator) and status (pending / active / suspended) | The Service | Set by the bootstrap rule or by an administrator |
| Date and time the account was created and last changed | The Service | |

We do **not** receive or store your Google password, profile photo, contacts or any other data from your Google account.

### 3.2 Technical data

When you use the Service, Cloudflare (see section 5.2), our server and its reverse proxy automatically receive your IP
address, the date and time,
the requested address, the response status, and your browser's user-agent string. These are written to web-server logs
used to keep the Service running and secure. See section 6 for how long they are kept.

### 3.3 Why we use it and on what legal basis

| Purpose | Legal basis |
|---------|-------------|
| Creating your account, signing you in, keeping you signed in, and enforcing your role and status | Performance of our arrangement with you under the Terms of Service (ZZPL Art. 12(1)(2); GDPR Art. 6(1)(b)) |
| Letting administrators review, approve, promote and suspend accounts | Our legitimate interest in controlling who can access Activist Data (ZZPL Art. 12(1)(6); GDPR Art. 6(1)(f)) |
| Security, abuse prevention and troubleshooting (logs, CSRF protection) | Our legitimate interest in protecting the Service and the data in it (ZZPL Art. 12(1)(6); GDPR Art. 6(1)(f)) |

## 4. Data about Activists

### 4.1 What we collect

Coordinators enter the following data about Activists, based on what the Activist provides when joining the campaign:

| Data | Required |
|------|----------|
| First and last name | Yes |
| Phone number (stored in a standard format) | Yes |
| Email address | No |
| Gender (male / female) | Yes |
| Type: student or citizen | Yes |
| Faculty (for students) or profession (for citizens) | No |
| Whether the Activist completed the campaign training | Yes (yes/no) |
| Accreditation status (not ordered, ordered, made, with the activist) | Yes (one of four states) |
| Whether the Activist joined the campaign's WhatsApp community | Yes (yes/no) |

The Service also records:

- which actions and shifts the Activist signed up for, and which team they were in;
- a participation history (each finished action the Activist took part in, with its name and date) and the number of
  actions attended; and
- when the record was created, changed and, if applicable, removed.

**Sign-up lists.** Coordinators can paste a list of names and phone numbers copied from a chat application. The pasted
text is processed only to find matching Activists and to show a review screen. It is not stored. Only the sign-ups the
coordinator confirms are saved.

### 4.2 Sensitive data

The fact that a person takes part in this campaign may reveal their political opinions, which is a special category of
personal data (ZZPL Art. 17; GDPR Art. 9). We process it only with the Activist's **explicit consent**, given when
they join the campaign and agree to be recorded in the Service (ZZPL Art. 17(2)(1); GDPR Art. 9(2)(a)).

We do not collect any other special category of data, such as health, religion or ethnicity. Coordinators are
instructed not to enter such information in any field.

### 4.3 Why we use it and on what legal basis

| Purpose | Legal basis |
|---------|-------------|
| Keeping a register of campaign Activists and contacting them about campaign actions | Consent (ZZPL Art. 12(1)(1) and 17(2)(1); GDPR Art. 6(1)(a) and 9(2)(a)) |
| Organising actions: signing up for shifts, forming balanced teams (by student/citizen type and gender), handing out materials and accreditations | Consent, as above |
| Keeping participation history and counts, so the campaign can recognise involvement and plan future actions | Consent, as above |

You may withdraw your consent at any time by writing to vlekic2002@gmail.com or telling your coordinator. Withdrawal does
not affect processing that took place before it. After withdrawal we delete your record, as described in section 6.

### 4.4 If you are an Activist and did not give us your data yourself

Your data is normally entered by a coordinator from what you told them when joining the campaign or signing up for an
action. If you believe your data is in the Service without your agreement, contact us and we will check and, if needed,
delete it.

## 5. Who can see the data and who we share it with

### 5.1 Inside the Service

- **Activist Data** can be seen and changed only by approved coordinators and administrators, who are bound by the
  confidentiality rules in our Terms of Service.
- **User data** (name, email, role, status) can be seen by administrators.
- People with a *pending* or *suspended* account cannot see any data.

### 5.2 Service providers

| Recipient | What they do | Data involved | Their policy |
|-----------|--------------|---------------|--------------|
| Google LLC / Google Ireland Ltd. | Sign-in with Google. The sign-in page loads Google's script, which sets Google's own cookies. | Your Google account data under your own agreement with Google; Google learns that you signed in to the Service. Google does **not** receive Activist Data. | [policies.google.com/privacy](https://policies.google.com/privacy) |
| Cloudflare, Inc. | Network and security provider. All traffic to and from https://vdv.goksi.tech passes through Cloudflare's network and an encrypted Cloudflare Tunnel to our server. Cloudflare terminates the HTTPS connection, filters malicious traffic and forwards requests to us. | Your IP address, request metadata (such as time, address requested, user-agent) and, while in transit, the content of requests and responses, which can include User and Activist Data. Cloudflare acts as our processor and does not store the content of the Service. It keeps its own technical and security logs under its policy. | [cloudflare.com/privacypolicy](https://www.cloudflare.com/privacypolicy/) |

The Service, its database and its backups run on server hardware that we operate ourselves, located in
Belgrade, Serbia. No cloud hosting provider stores the data.

### 5.3 Other disclosures

We do not sell or rent personal data, and we do not share it with political parties, other organisations, employers or
advertisers. We may disclose personal data only:

- if we are required to by law or by a binding order of a court or public authority, and then only to the extent
  required; or
- to an organisation that takes over the campaign or the Service, which will be bound by this policy, after we tell the
  people concerned.

## 6. How long we keep data

| Data | How long |
|------|----------|
| User account | While you have a role in the campaign. You can ask us to delete it at any time. Accounts that are never approved are deleted when administrators review pending accounts. |
| Activist record | Until the Activist withdraws consent or asks for deletion, and in any case no longer than one year after the campaign ends. |
| Participation history | Kept together with the Activist record and deleted with it. |
| Web-server logs on our server (IP address, user-agent) | Up to 30 days, then deleted or overwritten. Cloudflare's own logs are kept under Cloudflare's policy. |
| Database backups | Backups are made manually and are kept only as long as needed for recovery. Deleted data disappears from backups when the backups are replaced or deleted. |

**Removing an Activist.** When a coordinator removes an Activist in the Service, the record is first hidden from all
lists and search results but kept with the history of past actions. When an Activist withdraws consent or asks for
erasure, or the retention period above ends, we permanently delete or anonymise the record, including its link to past
actions.

## 7. Cookies and similar technologies

The Service uses only what it needs to work. These items are strictly necessary, so they do not need your consent.

| Name | Type | Purpose | Duration |
|------|------|---------|----------|
| `vdv_session` | Cookie (HttpOnly, Secure, SameSite=Lax) | Keeps you signed in. Contains a signed token with your user number. | 7 days, or until you sign out |
| `XSRF-TOKEN` | Cookie | Protects against cross-site request forgery | Until you close the browser |
| `vdv.installDismissed` | Browser local storage | Remembers that you closed the "install the app" banner | Until you clear your browser data |
| Service worker cache | Browser cache | Stores the application's own files (code, styles, icons) so it loads quickly and can be installed. Campaign data is not stored in it. | Until the app is updated or you clear your browser data |

The Google sign-in script, loaded from `accounts.google.com`, may set or read Google's own cookies. Those are governed
by Google's privacy policy.

We do not use analytics, advertising or social-media cookies or pixels.

## 8. Security

We protect the data with measures that include:

- sign-in only through Google, and a manual approval step before any data can be seen;
- role-based permissions enforced on the server for every request, and immediate effect of account suspension;
- session tokens in HttpOnly, Secure cookies, signed with a secret key, with a fixed 7-day lifetime;
- protection against cross-site request forgery;
- encrypted HTTPS connections between your browser and Cloudflare, and an encrypted tunnel from Cloudflare to our
  server, so the server accepts no direct connections from the internet;
- a database that cannot be reached from the internet; and
- deployment only through an authenticated, encrypted channel.

No system is completely secure. If a personal data breach occurs that is likely to put your rights at risk, we will
notify the Commissioner within 72 hours where the law requires it, and tell the people affected without undue delay.

## 9. International transfers

The data stored in the Service is kept in Belgrade, Serbia. Two providers may process personal data outside the
Republic of Serbia, including in the United States:

- **Google**, when you sign in with Google; and
- **Cloudflare**, which routes traffic through the data centre on its global network closest to you, usually in Europe,
  and keeps technical logs that may be processed in the United States.

Both companies rely on appropriate safeguards for these transfers, such as the EU–U.S. Data Privacy Framework and
standard contractual clauses. See their privacy policies for details.

## 10. Your rights

Whether you are a User or an Activist, you have the right to:

- **access**: find out whether we process your data and get a copy of it;
- **rectification**: have inaccurate data corrected and incomplete data completed;
- **erasure**: have your data deleted, for example when it is no longer needed or you withdraw consent;
- **restriction**: have the processing of your data limited in certain cases;
- **portability**: receive the data you gave us in a structured, machine-readable format, where processing is based on
  consent or contract;
- **objection**: object to processing based on our legitimate interest;
- **withdraw consent** at any time, without affecting processing done before the withdrawal; and
- **lodge a complaint** with the supervisory authority:
  Commissioner for Information of Public Importance and Personal Data Protection
  (Повереник за информације од јавног значаја и заштиту података о личности),
  Булевар краља Александра 15, 11000 Београд, [www.poverenik.rs](https://www.poverenik.rs).

To exercise any of these rights, write to vlekic2002@gmail.com. We may ask you to confirm your identity, for example by
writing from the email address or confirming the phone number we have on record. We will reply within 30 days. This
period can be extended by up to 60 more days for complex requests, in which case we will tell you why. Exercising your
rights is free of charge.

We do not make decisions about you based solely on automated processing that have legal or similarly significant
effects. Automatic team generation only proposes teams, and coordinators can change them.

## 11. Children

The Service is not intended for anyone under 18. Users must be at least 18. Coordinators must not record data about
anyone under 18. If we learn that we hold data about a person under 18, we will delete it.

## 12. Changes to this policy

We may update this policy when the Service or the law changes. We will publish the new version with a new "Last
updated" date. For material changes, we will tell Users inside the Service or by email before the changes take effect.
Where a change requires new consent from Activists, we will ask for it.

## 13. Contact

Opštinski tim Stari grad
Hilandarska 24, Belgrade, Serbia
Email: vlekic2002@gmail.com
