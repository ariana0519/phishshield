# PhishShield

A phishing simulation that measures **how someone behaves** when a phishing email lands in their inbox, then explains the risk score it gives them.

You use a fake browser with a fake inbox. PhishShield records actions such as clicks, scrolling and timing, and a Spring Boot backend turns them into a risk score with the reasons behind it.

![Risk score and event timeline](docs/dashboard.png)

If you fall for one of the emails, a short lesson shows the warning signs in that exact email.

## Why I built it

This began as my BSc Computer Science dissertation at Brunel University London. Many anti-phishing tools look at the email or the link. I wanted to look at the person: what do they do in the seconds before they give their details away?

I have since revised it. See [What I changed after the dissertation](#what-i-changed-after-the-dissertation).

## Run it

You need Java 17 or newer.

```bash
./mvnw spring-boot:run
```

Open <http://localhost:8080>, sign in to Acorn Mail with made-up details, open some emails, then click **Session dashboard**.

Run the tests with `./mvnw test`.

## How the score works

| Behaviour | Points |
|---|---|
| Submitted details on the phishing page | 45 |
| Clicked a phishing link | 35 |
| Rushed behaviour: fast first interaction, short session, high action rate | 10 each, 20 at most |
| Reported a phishing email | 10 taken off |

**0–24** low risk, **25–49** moderate risk, **50+** high risk.

Reporting a phishing email lowers the score, but never enough to hide that someone clicked a link. Reporting a real email is shown as a false alarm and doesn't change the score.

Rushed behaviour is capped below the moderate threshold, so being quick is never enough to be flagged. The scoring uses fixed rules, not machine learning, so every score can be explained.

## Privacy and security

- **Typed text is never recorded.** A key press is logged as "a key was pressed in this field", never which key. Login forms never send their contents.
- **Untrusted data is handled safely.** The API rejects malformed session IDs and event types, and the dashboard only displays data as plain text, which prevents stored XSS.
- **Local only.** There is no login, so the server only accepts connections from your own computer.
- **Fictional brands.** Every company in the simulation is made up, and a banner marks it as a simulation.

## How it fits together

```
Browser simulation  --POST events-->  Spring Boot API  -->  H2 database
Dashboard           <--risk score---  Rule-based analysis
```

| Part | Where |
|---|---|
| Simulation and dashboard (HTML, CSS, JavaScript) | `src/main/resources/static` |
| REST API | `BehaviourEventController` |
| Risk scoring | `BehaviourAnalysisService` |
| Tests | `src/test` |

![A phishing email in the simulation](docs/simulation.png)

## What I changed after the dissertation

- **Scoring:** submitting details on the phishing page used to add nothing, while a fast user who never touched a phishing link could be marked "Suspicious". Both are fixed and covered by tests.
- **Security:** the dashboard inserted event data as HTML, which allowed stored XSS. It now uses plain text, and the API validates its input.
- **Setup:** the frontend and backend now run together with one command on any computer.

## Limitations

- The point values are my own judgement, not learned from real users.
- Only the Acorn Mail inbox has working phishing links. The other services are there for realism.
- People may act differently when they know it is a simulation.

## What I'd do next

- Test it with volunteers, with ethical approval, and adjust the scoring using the results
- Measure how long people look at an email before clicking its link
