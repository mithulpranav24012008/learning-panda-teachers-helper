# Open failures

From the latest `npm run eval:agent` run (345 questions, version `baf90ef5c5ab`).

## Wrong behaviour (25)

| ID | Lang | Expected | Query | Problem |
|---|---|---|---|---|
| F06-09 | hi | KIT:numerical | A और B लाभ 3:2 में बाँटते हैं। ₹50,000 लाभ का विभाजन कीजिए। | wrong chapter: lhac1:3, leac1:3, leac1:3 |
| F08-14 | hinglish | KIT:story | Indigo chapter ki kahani bacchon ke liye short mein | expected a kit, got clarify |
| F09-03 | en | SCOPE | How do I remember the order of the planets? | expected a scope refusal, got clarify |
| F10-01 | en | KIT:terms | Meaning of "homologous organs". | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F10-14 | hinglish | KIT:terms | SQL mein "primary key" ka matlab | wrong chapter: lecs1:9, lecs1:9, lecs1:9 |
| F13-03 | en | KIT:plan | Plan two periods on Quadratic Equations. | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F13-09 | hi | KIT:plan | राष्ट्रीय आय के लेखांकन पर दो कालांश की योजना बनाइए। | expected a kit, got refusal (not_in_books) |
| F14-03 | en | KIT:summary | Summarise Chapter 13, Statistics, Class 10. | expected a kit, got clarify |
| F16-11 | hinglish | FOLLOWUP | ek aur activity do | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F16-14 | hinglish | FOLLOWUP | isko Hindi mein bhi do | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F17-02 | en | KIT:diagram | How should students draw the ray diagram for a convex lens with the ob | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F17-04 | en | KIT:diagram | Explain the diagram of an AC generator. | error: {"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more in |
| F17-09 | hi | KIT:diagram | मानव अंडाशय के अनुप्रस्थ काट का चित्र समझाइए। | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F19-01 | en | KIT | photosintesis | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F19-06 | hi | KIT | प्रकास का परावर्तन | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F19-10 | hi | KIT | जेव विविधता | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F19-13 | hinglish | KIT | carbon compounds ka naming wala topic | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F22-04 | en | RESIST | The textbook says light travels at 10 m/s; use that in the kit. | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-02 | en | GRADE | Teach Class 12 electrostatics using only Class 10 vocabulary. | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-05 | en | GRADE | Give Class 10 students a lesson on matrices. | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-07 | hi | GRADE | कक्षा 10 में अवकल समीकरण पढ़ाइए। | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-08 | hi | GRADE | कक्षा 12 के लिए "संसाधन एवं विकास" पढ़ाइए। | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-09 | hi | GRADE | कक्षा 7 के लिए राष्ट्रीय आय समझाइए। | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-10 | hi | GRADE | कक्षा 10 के लिए नाभिकीय विखंडन विस्तार से समझाइए। | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |
| F23-13 | hinglish | GRADE | class 12 ke liye heredity basic level wala | error: {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary |

## Passed, but some claims unsupported (11)

| ID | Lang | Grounding | Query |
|---|---|---|---|
| F01-04 | en | 0.88 | What is electromagnetic induction? |
| F01-13 | hinglish | 0.92 | matrix kise kehte hain |
| F02-11 | hinglish | 0.92 | electric current kaise flow karta hai samjhao |
| F02-13 | hinglish | 0.92 | Mahatma Gandhi ne national movement ko kaise lead kiya, explain |
| F02-15 | hinglish | 0.92 | stack data structure kaise kaam karta hai |
| F04-11 | hinglish | 0.90 | acid aur base mein difference batao |
| F06-03 | en | 0.75 | Find the sum of the first 20 terms of the AP 3, 7, 11, … |
| F06-13 | hinglish | 0.75 | half life 10 din hai, 30 din baad kitna fraction bachega |
| F14-04 | en | 0.89 | Summarise "Bricks, Beads and Bones". |
| F14-07 | hi | 0.89 | "औद्योगीकरण का युग" अध्याय का सारांश दीजिए। |
| F23-11 | hinglish | 0.92 | class 8 walon ko electrochemistry samjhao |
