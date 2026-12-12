# Method detail

## Field list

Only these fields are collected. Each carries its source, the date read and a confidence label.

| Field | Meaning | Allowed sources |
|---|---|---|
| Company name | Legal or trading name | Company site, public registry, the person's public profile the lookup returned when it names the company, Treg when connected |
| Company what-it-does | One sentence | Company site |
| Company engineering size | A band, as published | Company site, public job listings count, Treg |
| Company stage | Funding stage as announced | Company announcement, Treg |
| Profile link | URL of the public profile the lookup returned | Public profile |
| Role | Title as the person published it | Company team page, public GitHub bio, speaker page |
| Seniority | Individual contributor, lead, manager or executive | The title only, never another field. Labelled inferred, with the title quoted, unless the source states the level |
| Stack | Languages and tools | Public repositories, the person's own posts |
| Public footprint | Up to 3 items: repository, talk, post | Public URLs |
| Country | Country only, when the person states it | Public profile |
| Fit | Strong, partial, weak or unknown, with reasons | Derived from the above and the audience entry |

## Confidence labels

| Label | Meaning |
|---|---|
| confirmed | Two independent sources agree, or the source is first-party (the person's own site or the company's team page) |
| single source | One public source |
| inferred | Derived from other fields (seniority from a title, stack from repositories); the basis is stated, and the URL is the page the basis came from |

Every source URL is one a tool returned or a page that was read. A company name guessed from the email domain, with no such URL, is not a value: the cell reads "not found" and gaps names the domain.

When sources disagree on a field, keep every value with its source, label it single source (sources disagree), and never call it confirmed or pick one silently.

## Candidate matches

A match the adapter marks unverified may be someone else. It still goes in the artifact, in the Candidate matches table of section 3, so a person can check it:

- One row per person field returned (profile link, role, country), with its value, its source and the label its sources give it. A field whose sources disagree gets one row per value: the conflict is shown here, not only mentioned under gaps.
- A name the lookup returned is not on the field list. Its row reads "Returned, not kept", with the source and label.
- In Profiles, the person cells read "not found", and section 5 gives the reason: "unverified candidate, see section 3". Company fields come from the domain, not the match, so they stay in Profiles.
- A candidate's fields never count toward fit.

A role mailbox has no candidate: the account matched to it is dropped.

An inferred field is shown in italics with the inference: "stack: Go (inferred from 6 of 8 public repositories)".

## Never collected

- Home address, personal phone number, personal email other than the one supplied.
- Family, relationship status.
- Health, politics, religion.
- Age, gender, ethnicity, nationality, or any inference of them.
- Personal or private social accounts, or anything behind a login.
- Precise location.
- Salary or compensation.

## Fit read

| Fit | When |
|---|---|
| Strong | Role, stack and company size all match the audience entry, each with a source |
| Partial | Two of three match, or all three match with an inferred field |
| Weak | One or none match |
| Unknown | Fewer than two fields have a source |

Write the reasons as short clauses: "Role matches (platform engineer, team page). Stack matches (Go and Terraform, repositories). Company size unknown."

## Input cleaning

| Input | Treatment |
|---|---|
| Duplicate email or domain | Merged, counted |
| Role mailbox (`info@`, `support@`, `hello@`) | Company only, no person |
| Free-mail domain | Person only, no company |
| Malformed address | Listed under gaps |
| More contacts than the batch size | The first batch is processed; the rest are listed as not run |

## Treg cap

Paid lookups require the per-run cap in the workspace's `integrations` config. The run counts calls as it goes and stops before the cap. The coverage line states calls made and the cap.

## Retention

The person chooses how long profiles stay in the workspace. The handling section states it. The artifact holds personal data from public sources and nothing else.
