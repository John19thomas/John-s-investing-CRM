-- Public pipeline: India and Europe, grouped by publicly announced funding stage.
-- Only rounds reported in the press are used. The internal stage, status and notes are never published.
update public.private_companies c
set public_profile = c.public_profile || jsonb_build_object('region', 'india', 'stage', v.stage)
from (values
  ('Coral', 'Early'), ('Blacksmith', 'Series C'), ('Simplismart', 'Series B'), ('Matters.AI', 'Early'),
  ('Runable', 'Series A'), ('Arcfront', 'Early'), ('GreyLabs AI', 'Series A'), ('CodeAnt AI', 'Early'),
  ('Zamp', 'Early'), ('RapidClaims', 'Series A'), ('SPRY', 'Series A'), ('Ollive', 'Early')
) as v(name, stage)
where c.name = v.name and c.region = 'india' and c.public_profile is not null;

update public.private_companies c
set public_profile = v.p::jsonb || '{"region":"europe"}'::jsonb
from (values
  ('Lovable', '{"order":1,"stage":"Series C","line":"Build apps and websites by describing them in plain language","round":"$400M Series C · Aug 2026","founders":"Anton Osika · Fabian Hedin","location":"Stockholm","investors":"Menlo Ventures · Scaleup Europe Fund · Accel · Balderton Capital"}'),
  ('Fractile', '{"order":2,"stage":"Series C","line":"Inference chips that keep memory and compute together to run large AI models faster","round":"$720M Series C · Nov 2026","founders":"Walter Goodwin","location":"London","investors":"Thrive Capital · Founders Fund · Lightspeed · Redpoint"}'),
  ('Aikido Security', '{"order":3,"stage":"Series C","line":"One security platform for code cloud and runtime built for developers","round":"$370M Series C · Dec 2026","founded":"2022","founders":"Willem Delbare · Roeland Delrue · Felix Garriau · Madeline Lawrence","location":"Ghent","investors":"PSG Equity · Headline · Teachers'' Venture Growth"}'),
  ('Cambridge Aerospace', '{"order":4,"stage":"Series C","line":"Low-cost interceptors that stop drones and missiles","round":"$300M Series C · Aug 2026","founded":"2024","founders":"Steven Barrett (CEO)","location":"Cambridge","investors":"DFJ Growth · Accel · Lakestar · Lux"}'),
  ('Swap', '{"order":5,"stage":"Series C","line":"Operating system for online brands · returns · cross-border · tax","round":"$100M Series C · Jan 2026","founders":"Sam Atkinson (CEO)","location":"London","investors":"DST Global · ICONIQ · Cherry Ventures · QED Investors"}'),
  ('Exein', '{"order":6,"stage":"Series C","line":"Security software embedded inside connected devices","round":"€70M Series C · Jul 2025","founders":"Gianni Cuozzo","location":"Rome","investors":"Balderton Capital · Supernova · Lakestar · Partech"}'),
  ('Encord', '{"order":7,"stage":"Series C","line":"Data infrastructure for teams training physical and multimodal AI","round":"$60M Series C · Feb 2026","founded":"2020","founders":"Eric Landau · Ulrik Stig Hansen","location":"London · San Francisco","investors":"Wellington Management · CRV · N47 · Y Combinator"}'),
  ('Nevis', '{"order":8,"stage":"Series B","line":"AI agents that run the back office for wealth managers","round":"$70M Series B · Oct 2026","founded":"2024","location":"London · New York","investors":"EQT Ventures · Sequoia Capital · ICONIQ · Ribbit Capital"}'),
  ('Duvo', '{"order":9,"stage":"Series A","line":"AI agents that do back-office work for retailers and consumer goods companies","round":"$32M Series A · Oct 2026","founders":"Tomáš Čupr · Marek Paris · Martin Pecha","location":"Prague","investors":"Balderton Capital · Index Ventures · Northzone · Credo Ventures"}'),
  ('Runware', '{"order":10,"stage":"Series A","line":"One API for running AI models on purpose-built inference hardware","round":"$50M Series A · Dec 2025","founders":"Flaviu Radulescu","location":"London · San Francisco","investors":"Dawn Capital · Insight Partners · Speedinvest · Comcast Ventures"}'),
  ('Lace Lithography', '{"order":11,"stage":"Series A","line":"Chipmaking tools that pattern wafers with atoms instead of light","round":"$40M Series A · Mar 2026","founded":"2023","founders":"Bodil Holst · Adrià Salvador Palau","location":"Bergen","investors":"Atomico · M12 · Linse Capital · Vsquared Ventures"}'),
  ('Geordie AI', '{"order":12,"stage":"Series A","line":"Shows companies what their AI agents can reach and keeps them in bounds","round":"$30M Series A · May 2026","founders":"Henry Comfort · Benji Weber · Hanah Darley","location":"London","investors":"Balderton Capital · General Catalyst · Crosspoint Capital"}'),
  ('Lio', '{"order":13,"stage":"Series A","line":"AI agents that handle enterprise procurement on top of SAP and Coupa","round":"$30M Series A · Mar 2026","founders":"Vlad Keil · Lukas Heinzmann · Till Wagner","location":"Munich","website":"lio.ai","investors":"Andreessen Horowitz · SV Angel · Y Combinator"}'),
  ('Spott', '{"order":14,"stage":"Series A","line":"AI-native applicant tracking and CRM for recruitment agencies","round":"$21M Series A · Sep 2026","founded":"2024","founders":"Lander Degrève · Manu Vanderveeren · Samuel Smeys","location":"Leuven","website":"spott.io","investors":"Balderton Capital · Base10 Partners · Y Combinator"}'),
  ('Invokore', '{"order":15,"stage":"Early","line":"A new CPU architecture designed for agentic AI","founders":"Karl Mose · Alexandra Chadwick","location":"Cambridge","website":"invokore.com"}')
) as v(name, p)
where c.name = v.name and c.region = 'global';
