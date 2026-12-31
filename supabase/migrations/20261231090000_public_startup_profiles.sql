-- What the open website may say about a private company. NULL = not shown at all.
-- Kept separate from thesis / key_risks / notes, which are never published.
-- Shape: { order, line, location, founded, founders, round, investors }
alter table public.private_companies add column if not exists public_profile jsonb;
comment on column public.private_companies.public_profile is
  'Text shown on the public website. NULL keeps the company private. Public information only.';

update public.private_companies c
set public_profile = v.p::jsonb
from (values
  ('Coral', '{"order":1,"line":"AI that runs the US healthcare back office · patient intake · prior authorisation · insurance checks","location":"New York · Bengaluru","founded":"2024","founders":"Ajay Shrihari · Aniket Mohanty","round":"$12.5M · Apr 2026","investors":"Lightspeed · Z47"}'),
  ('Blacksmith', '{"order":2,"line":"Faster and cheaper CI runners for GitHub Actions now moving into AI code validation","location":"San Francisco · Bengaluru","founded":"2024","founders":"Aditya Jayaprakash · Aayush Shah · Aditya Maru","round":"$66M Series C · Oct 2026","investors":"Sequoia Capital · Premji Invest · Peak XV · GV · Y Combinator"}'),
  ('Simplismart', '{"order":3,"line":"Inference platform to deploy scale and monitor generative AI models","location":"Bengaluru","founded":"2022","founders":"Amritanshu Jain · Devansh Ghatak","round":"$14M Series B · Oct 2026","investors":"Dallas Venture Capital · NVIDIA · Accel · Shastra VC"}'),
  ('Matters.AI', '{"order":4,"line":"AI security engineer for data that stops risky movement by people and AI agents","location":"Bengaluru · San Francisco","founded":"2023","founders":"Keshava Murthy · Harsh Sahu","round":"$12M pre-Series A · Nov 2026","investors":"Tanglin Venture Partners · Kalaari Capital · Endiya Partners"}'),
  ('Runable', '{"order":5,"line":"General AI agent that helps small businesses build run and grow from one prompt","location":"Bengaluru","founded":"2025","founders":"Umesh Kumar · Saksham Sarda","round":"$21M Series A · Aug 2026","investors":"Susquehanna Venture Capital · Nexus Venture Partners · Together Fund"}'),
  ('Arcfront', '{"order":6,"line":"Turns how professionals make decisions into training data and RL environments for AI labs","location":"Bengaluru · San Francisco","founded":null,"founders":"Anshuman Singh · Naman Bhalla","round":"Launched Nov 2026","investors":null}'),
  ('GreyLabs AI', '{"order":7,"line":"Voice AI and speech analytics for Indian banks lenders and insurers","location":"Mumbai","founded":"2023","founders":"Aman Goel · Harshita Srivastava","round":"₹85 Cr Series A · Oct 2025","investors":"Elevation Capital · Z47"}'),
  ('CodeAnt AI', '{"order":8,"line":"AI code review and application security inside the pull request","location":"San Francisco · Bengaluru","founded":"2023","founders":"Amartya Jha · Chinmay Bharti","round":"$2M seed · May 2025","investors":"Y Combinator · Uncorrelated Ventures · VitalStage"}'),
  ('Zamp', '{"order":9,"line":"AI digital employees that run finance and operations workflows for large enterprises","location":"Bengaluru · San Francisco","founded":"2022","founders":"Amit Jain","round":"Seed · 2022","investors":"Sequoia Capital"}'),
  ('RapidClaims', '{"order":10,"line":"Autonomous medical coding and claims for US healthcare providers","location":"New York · Bengaluru","founded":"2023","founders":"Dushyant Mishra · Abhinay Vyas · Jot Sarup Singh","round":"$8M Series A · Apr 2025","investors":"Accel · Together Fund"}'),
  ('SPRY', '{"order":11,"line":"AI-native records billing and agents for US outpatient rehab clinics","location":"New Jersey · Pune","founded":"2021","founders":"Brijraj Bhuptani · Riyaz Rehman","round":"$15M Series A · Oct 2024","investors":"Flourish Ventures · Together Fund · Eight Roads · F-Prime"}'),
  ('Ollive', '{"order":12,"line":"Risk infrastructure for AI agents · evaluations · monitoring · liability","location":null,"founded":"2026","founders":"Mohit Goyal · Purvish Shah","round":null,"investors":null}')
) as v(name, p)
where c.name = v.name and c.region = 'india';
