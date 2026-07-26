# UAT Test Cases (Milestone 2D, Part P)

Each case records: **ID · Role · Preconditions · Steps · Expected · Actual ·
Status · Evidence · Defect · Tester · Date**. `Actual/Status/Evidence/Defect/
Tester/Date` are filled during execution (staging). Status ∈ {Pass, Fail, Blocked,
N/A}. Record the **feature-flag state** per run.

> Execution status: **NOT YET EXECUTED** (staging not provisioned). Cases are
> authored and ready.

| ID | Role | Preconditions | Steps | Expected result |
|---|---|---|---|---|
| UAT-AUTH-01 | Any | User exists | Sign in with valid creds | Lands on role-appropriate home; session set |
| UAT-AUTH-02 | Any | — | Sign in with bad creds | Rejected; generic error; no lockout leak |
| UAT-AUTH-03 | Any | Unauthenticated | Visit `/dashboard` | Redirected to `/login` |
| UAT-DASH-01 | Solicitor | Authed | Open dashboard | Role-appropriate widgets; no errors |
| UAT-WQ-01 | Paralegal | Flag work_queue_v2 ON | Open Work Queue | Firm-scoped items; paginated |
| UAT-MAT-01 | Solicitor | Matter exists | Open Matter Command Centre | Header, next actions, chronology, lifecycle chips render |
| UAT-CLI-01 | Solicitor | client_360 ON | Create a contact | Contact saved; appears in Clients list |
| UAT-CLI-02 | Solicitor | Legacy matter | Link matter to contact | Link set; `clientName` preserved; Client 360 shows it |
| UAT-C360-01 | Solicitor | Linked client | Open Client 360 | Counts (matters, documents, on-hold) correct; no doc list leak |
| UAT-DOC-01 | Paralegal | workspace ON | Upload a PDF | Upload succeeds; appears in workspace |
| UAT-DOC-02 | Paralegal | scanning ON | Upload EICAR test file (staging scanner) | Marked INFECTED; **not** downloadable/previewable |
| UAT-DOC-03 | Paralegal | scanning ON | Upload clean file | PENDING→CLEAN; becomes downloadable only after CLEAN |
| UAT-DOC-04 | Paralegal | Doc exists | Search + filter + paginate | Correct firm-scoped results |
| UAT-DOC-05 | Paralegal | Clean doc | Preview then download | Safe inline preview / attachment; signed URL expires |
| UAT-DOC-06 | Paralegal | Oversized/exe file | Attempt upload | Rejected (size / type) |
| UAT-VER-01 | Solicitor | versioning ON | Upload version 2 | v2 becomes current; v1 retained |
| UAT-VER-02 | Solicitor | ≥2 versions | Compare metadata + text (txt/md) | Metadata diff; text diff labelled; PDF shows "unavailable" |
| UAT-VER-03 | Solicitor | ≥2 versions | Restore v1 | New current version; history preserved; audited |
| UAT-RET-01 | Solicitor | versioning ON | Set retention classification + review date | Saved; "destruction not automated" shown |
| UAT-HOLD-01 | Supervisor | Doc exists | Apply legal hold (reason) | Hold set; badge shown; audited |
| UAT-HOLD-02 | Solicitor | Doc on hold | Attempt delete | Blocked (409); audited |
| UAT-HOLD-03 | Solicitor | Doc on hold | Attempt to create share | Blocked (409) |
| UAT-HOLD-04 | Supervisor | Doc on hold | Release hold (reason + confirm) | Released; audited |
| UAT-SHARE-01 | Solicitor | sharing ON | Create secure link (expiry + max downloads) | Raw link shown once; listed as Active |
| UAT-SHARE-02 | External | Valid link | Open public page + download | Minimal name + download; count increments |
| UAT-SHARE-03 | External | Limit reached / expired / revoked | Open link | Generic "unavailable"; no disclosure |
| UAT-SHARE-04 | External | Rapid repeated probing | Hit resolution many times | Rate-limited generic response |
| UAT-SHARE-05 | Solicitor | Active share | Revoke | Immediate; link then unavailable |
| UAT-BUN-01 | Solicitor | async_bundle ON | Generate a bundle | GENERATING→READY; no duplicate on retry; audited |
| UAT-TEN-01 | Firm A user | Firm B ids known | Attempt to read Firm B matter/doc/version/share | Safe 404 for every attempt |
| UAT-PERM-01 | Paralegal | — | Attempt retention/hold controls | Controls hidden; API returns 403 |
| UAT-RESP-01 | Any | — | View at 375/390/768/1024/1440px + 200% zoom | No horizontal overflow; usable |
| UAT-A11Y-01 | Any | — | Keyboard-only nav; check focus, dialog trap, labels | Operable; visible focus; associated errors |
| UAT-ERR-01 | Any | Storage/scanner down (staging) | Attempt download/upload | Safe error; no key/token leaked |

## Coverage note
This is the primary set; testers should extend per defect. Every Critical/High case
requires evidence (screenshot/log reference) and a tester + date on execution.
