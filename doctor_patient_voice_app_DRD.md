# Doctor--Patient Voice Communication App

## Design Requirements Document (DRD) and Technical Architecture

**Document status:** Initial planning reference\
**Version:** 1.0\
**Date:** 21 November 2026\
**Initial platform:** Android mobile application\
**Primary language pair:** Tamil ↔ English\
**Initial budget target:** ₹500 maximum for prototype testing\
**Product type:** Voice-first communication support for doctor--patient
conversations

------------------------------------------------------------------------

## 1. Purpose

Build a simple, reliable mobile application that helps a doctor and a
patient communicate when they do not share a comfortable language.

The initial use case is a doctor who speaks English and a patient who
speaks Tamil:

-   The patient speaks Tamil; the doctor receives an English
    transcription/translation.
-   The doctor speaks English; the patient receives Tamil text and Tamil
    audio.
-   The doctor can also select frequently used, predefined questions and
    play them in Tamil without recording and translating each time.
-   The application supports replay, correction and checks that
    important clinical details have not been lost during translation.
-   Conversation content is temporary by default and is not retained as
    a permanent patient record.

The application is a **communication aid**, not a diagnostic, triage,
prescribing or treatment recommendation system.

## 2. Goals and non-goals

### 2.1 Goals

1.  Deliver a mobile-first, minimal and easy-to-use experience.
2.  Support two-way spoken communication between English-speaking
    doctors and Tamil-speaking patients.
3.  Support both live/custom spoken questions and a library of common
    questions.
4.  Preserve the original spoken statement and make the translated
    meaning reviewable during the session.
5.  Detect possible loss or alteration of clinically important details.
6.  Allow replay and manual correction.
7.  Keep the first implementation affordable and avoid self-hosting
    large models.
8.  Avoid retaining conversation content after the consultation unless a
    future, explicit save/export feature is designed with appropriate
    consent.

### 2.2 Non-goals for the first version

-   Diagnosing diseases.
-   Recommending medicines, dosages or treatment.
-   Replacing a qualified interpreter or clinician.
-   Automatically deciding whether a patient needs emergency care.
-   Creating a permanent electronic health record.
-   Supporting every Indian language at launch.
-   Training a new speech or language model.
-   Claiming clinical-grade accuracy without a formal evaluation.

## 3. Users and core use cases

### Doctor

-   Speaks a question in English.
-   Selects a predefined question.
-   Reads the patient's English translation.
-   Replays the patient's original audio where appropriate.
-   Reviews flags for missing or changed clinical details.
-   Corrects a translation or asks the patient to clarify.

### Patient

-   Speaks naturally in Tamil, including common colloquial expressions.
-   Hears the doctor's question in Tamil.
-   Reads the Tamil version where useful.
-   Confirms, repeats or corrects a misunderstood statement.
-   Hears a question again if needed.

### Core use cases

  -----------------------------------------------------------------------
  ID                      Use case                Expected outcome
  ----------------------- ----------------------- -----------------------
  UC-01                   Patient speaks Tamil    Doctor sees English
                                                  text

  UC-02                   Doctor speaks English   Patient hears Tamil
                                                  audio and can see Tamil
                                                  text

  UC-03                   Doctor selects a        App plays pre-approved
                          standard question       Tamil audio

  UC-04                   Doctor replays a        Relevant audio is
                          translation             played again without
                                                  re-recording

  UC-05                   Translation may have    App flags the detail
                          lost a detail           for human review

  UC-06                   Patient or doctor       Text can be corrected
                          identifies an error     and audio regenerated

  UC-07                   Consultation ends       Temporary content is
                                                  cleared according to
                                                  the session policy
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. Proposed system architecture

### 4.1 High-level architecture

``` text
                         ANDROID MOBILE APP
                    (Flutter: Doctor / Patient UI)
                                  |
                                  | HTTPS
                                  v
                         PYTHON FASTAPI BACKEND
                                  |
              +-------------------+--------------------+
              |                   |                    |
              v                   v                    v
       Speech processing    Translation service   Verification layer
          (Saaras)              (Mayura)           (rules + dictionary)
              |                   |                    |
              +-------------------+--------------------+
                                  |
                                  v
                         Tamil speech generation
                             (Bulbul TTS)
                                  |
                                  v
                         Audio returned to app

     Predefined question library:
     approved English text + approved Tamil text + pre-generated Tamil audio

     Session data:
     temporary only; no permanent transcript database in the first version
```

The mobile app should call the backend rather than calling paid model
APIs directly. This keeps API credentials out of the app package and
allows usage limits, validation, logging controls and provider changes
to be managed centrally.

### 4.2 Recommended technology stack

  ------------------------------------------------------------------------
  Layer                   Recommended technology  Reason
  ----------------------- ----------------------- ------------------------
  Mobile app              Flutter                 Single Android-focused
                                                  codebase; good support
                                                  for audio capture and
                                                  playback

  Backend                 Python + FastAPI        Lightweight API layer;
                                                  convenient integration
                                                  with AI services and
                                                  Python validation logic

  API communication       HTTPS / REST            Simple initial
                                                  integration

  Speech recognition and  Sarvam Saaras v4        Speech-to-text and
  translation                                     direct
                                                  Indic-audio-to-English
                                                  translation

  Text translation        Sarvam Mayura v1        English text to Tamil
                                                  text

  Tamil text-to-speech    Sarvam Bulbul v4 Flash  Generate Tamil audio
                                                  from Tamil text

  English text-to-speech  Android native          Avoid another paid
                          Text-to-Speech          model/API for English
                                                  playback

  Verification            Python rules + curated  Predictable checks for
                          medical terminology     critical details
                          dictionary              

  Optional LLM            Agaram 2.5B or another  Experimental structured
                          evaluated text model    extraction or
                                                  suggestions only; not a
                                                  clinical authority

  Initial persistence     None for conversation   Supports the
                          content                 temporary-session design

  Future configuration    Small local JSON / app  Predefined question
  storage                 assets initially        catalogue
  ------------------------------------------------------------------------

**Do not introduce a database, authentication system, analytics platform
or cloud storage unless the first working flow genuinely needs it.** A
small configuration file and in-memory session handling are enough for
an early demonstration.

------------------------------------------------------------------------

## 5. End-to-end conversation flows

### 5.1 Flow A --- Patient speaks Tamil; doctor receives English

``` text
Patient taps microphone
        |
        v
App records Tamil audio
        |
        v
Audio is sent securely to FastAPI backend
        |
        v
Saaras v4 — translate mode
(Tamil audio -> English text)
        |
        v
Verification layer checks important details
        |
        +---- No obvious issue ----> Show English text to doctor
        |
        +---- Possible issue ------> Show warning / ask for clarification
        |
        v
Doctor reviews the translation
        |
        v
Doctor may replay original Tamil audio (if retained temporarily)
```

**Important implementation choice:** Saaras v4 has a direct translation
mode that can convert supported Indic-language audio, including Tamil,
into English text. Therefore, the first version does not necessarily
need a separate Tamil ASR model followed by a separate Tamil-to-English
translation model.

For evaluation, compare: - Saaras `translate` mode: Tamil audio →
English text. - Saaras `transcribe` mode: Tamil audio → Tamil text,
followed by a translation step.

The second path may be useful when preserving a Tamil transcript is
important. Test both using the same recordings and compare meaning,
numbers, negation, names and colloquial speech. Do not assume one route
is more accurate without testing.

### 5.2 Flow B --- Doctor speaks English; patient receives Tamil audio

``` text
Doctor taps microphone and speaks English
        |
        v
App records English audio
        |
        v
Audio is sent to FastAPI backend
        |
        v
Saaras v4 — transcribe mode
(English audio -> English text)
        |
        v
Mayura v1
(English text -> Tamil text)
        |
        v
Verification / display
        |
        v
Bulbul v4 Flash
(Tamil text -> Tamil audio)
        |
        v
Patient hears Tamil audio and sees Tamil text
```

The doctor must be able to speak, not only type. This flow provides that
capability.

### 5.3 Flow C --- Doctor selects a predefined question

``` text
Doctor opens common questions
        |
        v
Selects a question
        |
        v
App retrieves approved Tamil text and audio
        |
        v
Plays Tamil audio to patient
```

For these questions, do not call Saaras, Mayura or Bulbul every time.
Prepare and review the translations once, generate the audio in advance,
and bundle or cache the audio with the app.

This reduces latency, API usage and cost. The doctor should still be
able to record a custom English question whenever the predefined list is
insufficient.

### 5.4 Flow D --- Replay and correction

-   Keep the current turn's original audio, source text, translated text
    and generated audio in temporary session memory.
-   Provide separate replay controls for original and translated audio.
-   If the translation is wrong, allow an authorised user to edit the
    text.
-   Regenerate the target-language audio after a correction.
-   Mark edited content as manually corrected; do not silently overwrite
    the original machine output.
-   Clear temporary content when the session ends or the user chooses to
    clear it.

------------------------------------------------------------------------

## 6. Model selection and responsibilities

### 6.1 Sarvam Saaras v4 --- speech recognition / speech translation

**Role** - Tamil audio → English text using translation mode. - English
audio → English text using transcription mode. - Optionally Tamil audio
→ Tamil transcript using transcription mode.

**Why use it** - One service can cover the speech input for both
directions. - Direct Tamil-audio-to-English-text can avoid a separate
translation stage. - API integration avoids deploying and maintaining an
ASR model server.

**Trade-offs** - API calls cost money after any free credits are
exhausted. - Accuracy depends on accent, noise, microphone quality,
speaking speed and medical vocabulary. - Network access is required. -
Provider availability, rate limits, data handling and pricing may
change. - A transcript can be fluent but still wrong; human review and
evaluation are essential.

### 6.2 Sarvam Mayura v1 --- text translation

**Role** - English text → Tamil text for the doctor's spoken
questions. - Can also be evaluated for Tamil → English if using the
two-stage patient input route.

**Why use it** - Keeps the translation component separate from speech
recognition. - Allows the translated Tamil text to be displayed before
or alongside audio playback.

**Trade-offs** - Translation may simplify, omit or change medically
important details. - A model can translate a phrase naturally while
getting a number, negation or clinical term wrong. - The app must not
assume that a fluent translation is a faithful translation.

### 6.3 Sarvam Bulbul v4 Flash --- Tamil text-to-speech

**Role** - Tamil text → Tamil audio.

**Why use it** - Gives the patient spoken Tamil output. - Can generate
audio for custom doctor questions. - Pre-generated audio can be reused
for standard questions.

**Trade-offs** - TTS speaks the text it receives; it does not verify
that the translation is medically correct. - Pronunciation of
abbreviations, medicine names, quantities and uncommon medical terms
must be tested. - Do not generate and play audio until the translated
text has passed the application's checks or has been reviewed when
required.

### 6.4 Android native Text-to-Speech --- English playback

**Role** - Optional English read-aloud for the doctor. - Avoids adding a
paid English TTS provider.

**Trade-offs** - Voice availability and quality depend on the Android
device and installed language packs. - The doctor can also read the
English text directly, so this feature can be optional.

### 6.5 Agaram 2.5B --- optional text model

Agaram 2.5B is a text language model, not a speech-recognition model and
not a text-to-speech model.

Potential experiments: - Identify medical terms in already-transcribed
text. - Produce a structured draft of symptoms, duration and location. -
Suggest simpler wording for a patient-facing sentence. - Compare
Tamil/Tanglish text handling with other translation or language models.

**Do not make Agaram responsible for deciding the correct medical
meaning, diagnosing a patient, changing a patient's statement or
approving a translation.** Treat its output as an untrusted suggestion
that must be checked. It is optional and should not be included in the
critical path for the first build.

### 6.6 Open-source / on-device alternatives

  ------------------------------------------------------------------------
  Model / project         Potential use            Important consideration
  ----------------------- ------------------------ -----------------------
  Shruti Tamil (Udgam     On-device Tamil-English  Reported limitations
  Labs)                   ASR experiments          include number
                                                   confusion and limited
                                                   noisy-audio evaluation;
                                                   test on your own data

  AI4Bharat               Open-source Indic speech Requires integration
  IndicConformer ASR      recognition              and likely hosting or
                                                   on-device deployment
                                                   work

  AI4Bharat IndicTrans2   Open-source text         Requires
                          translation              deployment/inference
                                                   setup and evaluation

  Agaram 2.5B             Tamil/Tanglish/English   Not an ASR or TTS
                          text experiments         model; not suitable as
                                                   an unchecked clinical
                                                   authority
  ------------------------------------------------------------------------

**Self-hosting is not automatically free.** Model weights may be free to
download, but inference still needs a capable device or server,
deployment work, monitoring and maintenance. On-device inference can
reduce recurring API cost but may introduce app size, speed, memory and
compatibility challenges.

------------------------------------------------------------------------

## 7. Features that differentiate the project

The differentiator should be **meaning-preserving clinical
communication**, not simply connecting speech and translation APIs.

### 7.1 Clinical terminology handling

Create a small, reviewed terminology dictionary containing: - Common
symptoms: pain, fever, cough, dizziness, vomiting, etc. - Body parts and
locations. - Time and duration expressions. - Left/right, upper/lower
and other location qualifiers. - Common medicine-related words. - Common
allergy-related words. - Frequently used colloquial Tamil and Tanglish
expressions.

The dictionary can support: - Recognising common local expressions. -
Mapping colloquial phrases to a standard concept for display. -
Highlighting uncertain or unfamiliar medical terms. - Supplying relevant
terms as model hints where supported.

Do not automatically replace the patient's original words. Preserve the
original transcript/audio and show any normalised wording separately.

### 7.2 Clinical meaning verification

Build a deterministic validation layer that checks whether important
fields are preserved between the source and translated text.

  -----------------------------------------------------------------------
  Detail to check         Example                 Why it matters
  ----------------------- ----------------------- -----------------------
  Negation                "No fever" vs "fever"   Reversing a negative
                                                  statement changes
                                                  meaning

  Duration                3 days vs 3 weeks       Time period can affect
                                                  clinical interpretation

  Quantity                1 tablet vs 2 tablets   Numbers must not change

  Body side               Left vs right           Location must be
                                                  preserved

  Symptom                 Headache vs stomach     Symptom identity must
                          pain                    be preserved

  Frequency               Once daily vs twice     Frequency must not be
                          daily                   altered

  Allergy                 Has allergy vs no known A missed allergy
                          allergy                 statement can be
                                                  dangerous
  -----------------------------------------------------------------------

**Suggested first implementation** 1. Extract numbers, units, time
expressions and directional terms from the source text. 2. Check whether
equivalent values appear in the translated text. 3. Detect negation
words in both languages using a curated list. 4. Check important
symptom/body-part terms against the terminology dictionary. 5. Flag
missing, conflicting or uncertain fields. 6. Ask the doctor or patient
to confirm; never silently invent missing information.

Start with a small rule-based system. Add an LLM only as a secondary
suggestion mechanism after you have test cases and can measure its
performance.

### 7.3 Patient confirmation

After a patient speaks: - Show the Tamil transcript where available. -
Show the English translation to the doctor. - Allow the patient/doctor
to replay the original recording. - Let the doctor ask whether the
translation represents what the patient said. - Provide a simple
correction or clarification path.

A confirmation control should not be treated as proof of clinical
correctness. It is an additional communication check.

### 7.4 Patient-friendly wording

Offer an optional simpler Tamil phrasing for a translated question. Keep
the original translation available so the doctor can compare them.

Do not allow an LLM to simplify a question in a way that removes
clinical meaning, qualifiers or important context.

### 7.5 Structured consultation summary

After the consultation, the app may prepare a draft containing: - Main
symptoms mentioned. - Duration. - Location. - Relevant yes/no
responses. - Unclear or unconfirmed statements.

The doctor must review and approve the summary. The first version should
not save it permanently by default.

### 7.6 Predefined questions

Start with approximately 15--20 reviewed questions, for example:

  -----------------------------------------------------------------------
  English question                    Tamil question
  ----------------------------------- -----------------------------------
  Where is the pain?                  வலி எங்கே இருக்கிறது?

  How long have you had this problem? இந்தப் பிரச்சினை எவ்வளவு நாட்களாக
                                      இருக்கிறது?

  Do you have a fever?                உங்களுக்கு காய்ச்சல் இருக்கிறதா?

  Are you taking any medication?      நீங்கள் ஏதாவது மருந்து
                                      எடுத்துக்கொள்கிறீர்களா?

  Do you have any allergies?          உங்களுக்கு ஏதாவது ஒவ்வாமை இருக்கிறதா?

  Is the pain constant or does it     வலி தொடர்ந்து இருக்கிறதா அல்லது விட்டு
  come and go?                        விட்டுப் வருகிறதா?
  -----------------------------------------------------------------------

Have a fluent Tamil speaker and, ideally, a qualified clinician review
the wording before using it in a clinical setting.

For each question, keep: - Stable question ID. - English source text. -
Approved Tamil text. - Audio file or generated audio asset. - Version /
review status.

Do not generate these questions dynamically on every use. Pre-generated
audio reduces cost and delay.

------------------------------------------------------------------------

## 8. User interface and user experience requirements

The UI should be minimal, readable and usable by people who may not be
comfortable with technology.

### 8.1 Main screen

Suggested layout: - Clear Doctor / Patient language labels. - Large
**Patient speaks** button. - Large **Doctor speaks** button. - **Common
questions** button. - Current conversation turn displayed as a simple
card. - Separate replay buttons for original and translated audio. -
Clear / End session button.

### 8.2 Conversation card

Each turn should show: - Speaker. - Original language text, when
available. - Translated text. - Audio replay controls. - Verification
status, if a check raised a concern. - Edit / clarify action.

### 8.3 UX requirements

-   Large touch targets.
-   High-contrast text.
-   Clear recording state (recording, processing, ready, failed).
-   Visible microphone permission explanation.
-   Prevent accidental duplicate submissions.
-   Show a useful message when network access fails.
-   Allow replay without making another model request.
-   Do not make the user wait on an unresponsive screen.
-   Do not automatically play audio at a surprising volume.
-   Provide a way to stop audio immediately.
-   Keep the patient-facing screen uncluttered.

------------------------------------------------------------------------

## 9. Privacy, security and safety requirements

This is a healthcare-related application. Privacy and safety must be
considered from the first prototype.

### 9.1 Data handling

-   Do not permanently store patient audio, transcripts or translations
    in the first version.
-   Hold data only for the active turn/session where possible.
-   Clear temporary files and memory when the session ends.
-   Avoid putting patient text or audio in application logs, analytics
    or crash reports.
-   Use HTTPS for app-to-backend communication.
-   Keep API keys only on the backend, never inside the Flutter
    application.
-   Apply request limits and prevent unauthorised API use.
-   Review each provider's current data-retention, processing and
    privacy terms before sending any real patient information.
-   Do not claim that data is never retained unless the provider's
    contractual terms and configuration establish that.

### 9.2 Safety

-   The app must not diagnose or prescribe.
-   Do not use generated output as a substitute for clinician judgement.
-   Preserve original statements when a translation is uncertain.
-   Flag missing numbers, negations, duration and body-side details.
-   Require human review for flagged or clinically significant content.
-   Do not silently "correct" what the patient said.
-   Provide a fallback: ask the patient to repeat, use a human
    interpreter or communicate another way.

### 9.3 Test data

For development and demonstrations: - Use fictional patient scenarios or
consenting volunteers. - Do not record identifiable patients in
hospitals without proper authorisation and informed consent. - Do not
use real medical records as test data unless the appropriate legal,
ethical and institutional permissions are in place.

------------------------------------------------------------------------

## 10. Cost plan and ₹500 budget control

The initial budget is a hard ceiling, not a target to spend.

Sarvam's published pricing and free-credit offers can change. Check the
current pricing page before using paid APIs. The figures below are an
illustrative estimate based on the pricing information reviewed during
planning, not a guaranteed quote.

### 10.1 Illustrative API cost

  Service                                           Example usage                    Indicative cost
  ------------------------ -------------------------------------- ----------------------------------
  Saaras speech-to-text             100 audio minutes × ₹0.49/min                                ₹49
  Bulbul TTS                 50,000 characters × ₹1 / 1,000 chars                                ₹50
  Mayura translation         50,000 characters × ₹2 / 1,000 chars                               ₹100
  **Illustrative total**                                            **₹199 before applicable taxes**

The actual bill depends on the current pricing, request sizes, retries,
audio length, provider terms and applicable taxes. Verify current prices
before making calls.

A previously published Sarvam offer mentioned ₹100 in free credits for
verified users, shared across APIs. Confirm eligibility and current
availability in your own account; do not rely on it as guaranteed
funding.

### 10.2 Cost-control requirements

Implement these controls before testing at scale: 1. Keep a backend
usage counter for speech minutes, translation characters and TTS
characters. 2. Set a hard spending/usage threshold below ₹500 to leave
room for taxes and unexpected calls. 3. Add a kill switch to disable
paid API calls. 4. Set a maximum recording duration. 5. Do not
regenerate audio if a cached/pre-generated file is available. 6. Do not
call translation APIs for predefined questions. 7. Avoid repeated
requests caused by double taps or network retries. 8. Use short,
fictional test conversations. 9. Check provider usage dashboards after
each test session.

**Important:** An internal counter does not automatically cap the
provider's bill. Configure provider-side limits if available, and
monitor usage manually. Stop testing when the internal threshold is
reached.

### 10.3 Where to save money

-   Use Android native TTS for English playback.
-   Pre-generate Tamil audio for standard questions.
-   Use Saaras direct Tamil-to-English translation rather than chaining
    unnecessary models.
-   Avoid an LLM in every turn.
-   Do not host open-source models for the first prototype.
-   Keep the first version database-free.

------------------------------------------------------------------------

## 11. Repositories and code reuse strategy

Existing healthcare repositories may provide useful workflows or
examples, but their code should be reviewed before adoption.

Candidate projects mentioned during planning: - RuralCare Assist. - ICMR
triage-related project.

The exact repository URLs, maintainers, licences, current status and
implementation details must be verified before using them. Do not assume
a repository is reusable merely because it is public.

### Repository evaluation checklist

-   [ ] Confirm the exact repository URL and owner.
-   [ ] Read the licence and attribution requirements.
-   [ ] Check whether the project builds and runs.
-   [ ] Identify the programming language and framework.
-   [ ] Identify whether it is a mobile app, web app, backend or
    research prototype.
-   [ ] Review how it handles audio, translations and patient data.
-   [ ] Check whether its features are relevant to this app.
-   [ ] Remove or avoid unrelated diagnosis/triage features.
-   [ ] Check dependencies, security issues and maintenance status.
-   [ ] Reuse individual modules only where they reduce work without
    compromising the architecture.

**Recommended approach:** Build the Flutter interface and voice pipeline
around the requirements in this document. Reuse proven modules from
existing repositories only after technical and licence review. Do not
make an unverified repository the foundation of the application.

------------------------------------------------------------------------

## 12. Testing and evaluation plan

A voice translation demo is not enough. Test whether the meaning is
preserved.

### 12.1 Initial test dataset

Create a small set of fictional Tamil-English medical role-play
examples: - Common symptoms. - Different durations. - Left/right
body-side references. - Negative statements. - Numbers and quantities. -
Medicine names. - Allergies. - Colloquial Tamil and Tanglish. -
Background noise and different speaking speeds.

Use consenting volunteers for recordings. Keep a manually reviewed
reference transcript/translation for each test.

### 12.2 Test cases

  Test                      What to verify
  ------------------------- ---------------------------------------------
  Clear Tamil speech        Correct meaning in English
  Colloquial Tamil          Important meaning retained
  Tanglish                  Words are understood or flagged
  Background noise          System handles or reports uncertainty
  Negation                  "No fever" is not changed to "fever"
  Numbers                   Three days is not changed to two days
  Body side                 Left is not changed to right
  English doctor question   Correct English transcript
  Tamil translation         Patient-facing Tamil is understandable
  Tamil TTS                 Pronunciation is understandable
  Replay                    Replays correct audio without new API call
  Predefined question       Plays correct approved Tamil audio
  Correction                Edited text produces updated audio
  Session end               Temporary content is cleared
  Network failure           User receives a clear retry/fallback option

### 12.3 Metrics to track

-   Speech transcription error rate.
-   Translation meaning accuracy, reviewed by fluent speakers.
-   Critical-detail preservation rate (negation, number, duration, side,
    symptom).
-   Percentage of turns requiring manual correction.
-   Time from end of speech to translated output.
-   TTS intelligibility, assessed by Tamil speakers.
-   API cost per conversation.
-   Session cleanup success.

Do not claim a clinical accuracy percentage from a tiny demo dataset.
Report the number of examples tested, the test conditions and known
limitations.

------------------------------------------------------------------------

## 13. Pros and cons of the proposed architecture

### 13.1 API-first architecture (recommended for the first version)

**Pros** - Fastest way to build a working prototype. - No need to deploy
or maintain large speech models. - Less infrastructure work. - Easier to
change providers or models behind the backend. - Better fit for a ₹500
experimentation budget, subject to usage. - Lets the team focus on
mobile UX and clinical meaning checks.

**Cons** - Usage can create recurring costs. - Requires internet
connectivity. - Depends on provider uptime, rate limits and API
changes. - Audio/text may be processed by an external provider; privacy
terms must be reviewed. - Less control over model internals and update
schedules. - Accuracy may vary across dialects, accents and noisy
environments.

### 13.2 Self-hosted open-source models

**Pros** - More control over model deployment and data flow. - Can avoid
per-request provider charges when suitable infrastructure already
exists. - Potential for offline or on-device operation. - Greater
freedom to experiment with model versions.

**Cons** - Hosting hardware or cloud compute may cost more than API
testing. - Deployment, optimisation and maintenance take time. - Mobile
inference can be slow or memory-intensive. - Model integration and
licences need review. - Accuracy and performance must be evaluated. -
Not automatically private or free simply because the weights are open.

### 13.3 Hybrid architecture (possible future direction)

Use APIs for the first version, then move selected tasks to
on-device/open-source models if testing proves that it reduces cost or
improves privacy without unacceptable accuracy loss.

**Pros** - Can balance cost, privacy, offline support and quality. -
Allows a gradual migration. - Keeps the backend able to select different
providers/models.

**Cons** - More complex architecture. - Multiple model paths require
consistent testing. - On-device and API outputs may differ. - More code
and maintenance.

### 13.4 Rule-based verification versus LLM verification

  -----------------------------------------------------------------------
  Approach                Pros                    Cons
  ----------------------- ----------------------- -----------------------
  Rules + terminology     Predictable, cheap,     Needs careful
  dictionary              explainable; good for   Tamil/English rules;
                          numbers, negation and   may miss complex
                          left/right checks       paraphrases

  LLM-based checks        Can interpret varied    Can hallucinate, miss
                          wording and suggest     errors or confidently
                          structured fields       approve wrong content;
                                                  adds cost and latency

  Hybrid (recommended)    Rules catch known       More components; still
                          high-risk details; LLM  requires human review
                          may suggest additional  
                          review items            
  -----------------------------------------------------------------------

Use deterministic checks for known critical fields. An LLM should be
advisory only and should never silently rewrite the patient's statement.

------------------------------------------------------------------------

## 14. Implementation plan

### Phase 1 --- Validate the models before building the full app

-   [ ] Create 10--20 fictional Tamil medical role-play recordings.
-   [ ] Test Saaras Tamil `translate` mode.
-   [ ] Test Saaras Tamil `transcribe` mode.
-   [ ] Compare both routes for meaning preservation.
-   [ ] Test English audio transcription with Saaras.
-   [ ] Test Mayura English-to-Tamil translation.
-   [ ] Test Bulbul Tamil speech generation.
-   [ ] Test Tamil output with fluent Tamil speakers.
-   [ ] Record latency, mistakes and estimated API cost.

**Exit condition:** The team has evidence that the basic two-way flow
works acceptably on its chosen test examples.

### Phase 2 --- Build the mobile interaction

-   [ ] Create Flutter project.
-   [ ] Build a minimal doctor/patient conversation screen.
-   [ ] Implement microphone permissions and recording.
-   [ ] Implement audio playback and replay.
-   [ ] Implement recording/processing/error states.
-   [ ] Add the common-question screen.
-   [ ] Add session clear/end action.

### Phase 3 --- Build backend and API integration

-   [ ] Create FastAPI service.
-   [ ] Store provider keys in backend environment secrets.
-   [ ] Add Saaras integration.
-   [ ] Add Mayura integration.
-   [ ] Add Bulbul integration.
-   [ ] Add request timeout and error handling.
-   [ ] Add recording duration and request-size limits.
-   [ ] Add usage counters and a spending kill switch.
-   [ ] Ensure logs do not contain patient content.

### Phase 4 --- Add differentiating features

-   [ ] Create a reviewed Tamil-English medical terminology list.
-   [ ] Add critical-detail extraction/checks.
-   [ ] Add negation, number, duration and body-side checks.
-   [ ] Add warning and clarification UI.
-   [ ] Add text correction and audio regeneration.
-   [ ] Add patient confirmation.
-   [ ] Add a draft structured summary for doctor review.

### Phase 5 --- Evaluate and prepare the demonstration

-   [ ] Run the test matrix.
-   [ ] Have fluent Tamil speakers review translations and audio.
-   [ ] Record known limitations.
-   [ ] Demonstrate both directions.
-   [ ] Demonstrate predefined questions.
-   [ ] Demonstrate a deliberately introduced translation error and its
    warning.
-   [ ] Demonstrate replay and correction.
-   [ ] Demonstrate session cleanup.
-   [ ] Report API usage and cost honestly.

------------------------------------------------------------------------

## 15. Risks and mitigations

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Incorrect medical       High                    Human review, source
  translation                                     replay, critical-detail
                                                  checks

  Negation or number      High                    Deterministic
  changed                                         validation and
                                                  clarification

  Poor recognition of     High                    Collect representative
  local Tamil/Tanglish                            consented test
                                                  examples; flag
                                                  uncertainty

  Noisy hospital          High                    Test noise conditions;
  environment                                     use close microphone;
                                                  fallback to
                                                  repeat/text/human
                                                  interpreter

  API outage or network   Medium--high            Clear error state and
  loss                                            fallback; predefined
                                                  questions can work
                                                  offline if bundled

  Unexpected API cost     Medium                  Usage counter, request
                                                  limits, kill switch and
                                                  provider dashboard
                                                  monitoring

  Sensitive content in    High                    Redact/disable content
  logs                                            logging and test
                                                  cleanup

  TTS mispronounces a     Medium--high            Review audio; maintain
  medical term                                    approved
                                                  pronunciation/text for
                                                  common terms

  LLM changes clinical    High                    Do not let LLM silently
  meaning                                         rewrite; human approval

  Unclear repository      Medium                  Verify licence before
  licence                                         copying or adapting
                                                  code
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Important decisions to make before development

1.  **Shared-device or separate-device workflow:** Will the doctor and
    patient use one phone/tablet passed between them, or will the doctor
    operate the phone while the patient speaks?
2.  **Tamil variety:** Which local spoken Tamil should be prioritised
    for initial testing? Start with the dialects represented by your
    test users; avoid claiming support for all Tamil dialects.
3.  **Connectivity:** Is internet access assumed during consultations?
    The API-first architecture requires it for custom speech turns.
4.  **Audio retention:** How long does the app need to keep the current
    turn's audio for replay? Define a short session-only policy.
5.  **Clinical review:** Who will review the standard questions,
    terminology dictionary and test translations?
6.  **Demo scope:** Keep diagnosis and triage out of scope unless a
    qualified clinical team and a separate safety evaluation are
    available.

------------------------------------------------------------------------

## 17. Recommended first-version scope

Build these capabilities first:

1.  Patient Tamil audio → English text.
2.  Doctor English audio → Tamil text + Tamil audio.
3.  A library of 15--20 predefined doctor questions with pre-generated
    Tamil audio.
4.  Replay original and translated audio.
5.  Edit/correct text and regenerate target audio.
6.  Rule-based checks for negation, numbers, duration and body side.
7.  Session-only processing and clear-session behaviour.
8.  A small evaluation set with documented results.

Do not initially add: - Multiple languages. - Full EHR integration. -
Diagnosis or treatment suggestions. - Permanent patient profiles. -
Complex user roles. - A large LLM workflow. - Self-hosted model
infrastructure.

This scope is small enough to build incrementally while still
demonstrating a meaningful technical contribution.

------------------------------------------------------------------------

## 18. References and official resources

### Speech and language models

-   Sarvam AI documentation: https://docs.sarvam.ai/
-   Sarvam AI pricing: https://www.sarvam.ai/pricing
-   Agaram 2.5B repository: https://github.com/Murai-Labs/Agaram-2.5B
-   AI4Bharat IndicConformer ASR:
    https://github.com/AI4Bharat/IndicConformerASR
-   AI4Bharat IndicTrans2: https://github.com/AI4Bharat/IndicTrans2
-   Udgam Labs / Shruti Tamil: https://github.com/udgam-labs

### Development frameworks

-   Flutter: https://docs.flutter.dev/
-   FastAPI: https://fastapi.tiangolo.com/
-   Android Text-to-Speech:
    https://developer.android.com/reference/android/speech/tts/TextToSpeech

### Existing healthcare repositories

The RuralCare Assist and ICMR triage-related repositories mentioned
during planning should be added here only after confirming their exact
repository URLs, licences and current implementation status. Do not copy
code until those checks are complete.

### Hackathon

-   India Runs on Voice --- Scaler × Wispr Flow: https://aktutor.com/\
    Check the official hackathon page and current round-specific rules
    for submission requirements and any restrictions on external APIs or
    hosted models. The use of an API should not be assumed to be
    explicitly approved or prohibited without checking the applicable
    rules.

------------------------------------------------------------------------

## 19. Final recommendation

Use **Flutter + FastAPI + Saaras v4 + Mayura v1 + Bulbul v4 Flash**,
with Android native TTS for optional English playback.

Keep the first version API-first and database-free. Use pre-generated
Tamil audio for common questions. Put the project's original engineering
effort into: - preserving clinical meaning, - detecting lost or changed
critical details, - supporting local spoken Tamil, - patient/doctor
confirmation, - replay and correction, - privacy-conscious temporary
sessions, - and a transparent evaluation process.

The project's strongest positioning is:

> **A Tamil-first, two-way clinical communication assistant that helps
> doctors and patients understand each other while checking that
> important medical details are not lost in translation.**

It should be presented as a communication-support prototype with human
oversight, not as a clinically validated interpreter or medical decision
system.
