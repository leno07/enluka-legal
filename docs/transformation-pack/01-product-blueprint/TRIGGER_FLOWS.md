# Trigger and Automation Flows

## Birthday SMS flow
1. Nightly scheduler queries active clients whose local birthday is in the configured lead window.
2. Exclude deceased clients, minors where inappropriate, protected matters, opted-out contacts, invalid mobile numbers and clients with a firm-configured sensitivity suppression.
3. Create a `communication_candidate` with deduplication key `firm:client:birthday:year`.
4. Resolve approved template, sender identity, local time zone and preferred language.
5. Optional approval step for VIP or restricted clients.
6. Queue SMS for the permitted local sending window.
7. Provider webhook records delivered, failed or undeliverable status.
8. Write communication timeline and immutable audit event.
9. Failed numbers create a data-quality task, not repeated retries beyond policy.

## Court order to deadline flow
Upload -> malware scan -> OCR/PDF parse -> AI extraction -> structured candidates -> human validation -> date-calculation engine -> conflict check against existing dates -> create deadlines -> calendar sync -> reminder schedule -> acknowledgement/escalation -> completion or breach record.

## New client onboarding
Enquiry -> duplicate search -> preliminary conflict -> consultation -> estimate -> conflict approval -> identity/AML -> engagement pack -> signature -> payment on account -> matter creation -> workflow recipe -> portal invitation.

## Billing flow
Billing window opens -> collect unbilled time/disbursements -> apply fee arrangement -> pre-bill -> fee-earner review -> supervisor approval -> finance validation -> post immutable ledger entries -> issue invoice -> portal/email delivery -> payment and allocation -> collection reminders.

## Matter inactivity flow
Daily scan -> calculate inactivity by matter type/stage -> suppress paused/awaiting-court matters -> notify owner -> create recovery task -> escalate after policy threshold -> report unresolved stale matters.
