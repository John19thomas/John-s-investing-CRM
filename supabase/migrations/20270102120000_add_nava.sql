-- Adds Nava (formerly Kluisz) to the India list, from public press coverage.
insert into public.private_companies (user_id, name, sector, region, status, stage, round, thesis, public_profile)
select o.user_id, 'Nava', 'AI cloud / GPU infrastructure', 'india', 'watching', 'Series A', '$22M Series A (Apr 2026)',
$t$Full-stack AI cloud for Asia-Pacific, combining GPU compute, data centres and developer tools for companies building AI models.

Location: Bengaluru, India / Singapore (regional headquarters)

Founded: 2025 (formerly Kluisz)

Notes: Founded by Abhinav Sinha (CEO, ex-OYO COO and CPO), Vamshidhar Reddy (ex-McKinsey) and Abhijeet Singh (ex-Jio). $22M Series A Apr 2026 led by Greenoaks with RTP Global and Unicorn India Ventures; earlier $9.6M seed, about $31.6M in total. From public press coverage.$t$,
'{"order":13,"region":"india","stage":"Series A","line":"Full-stack AI cloud for Asia-Pacific · GPU compute · data centres · developer tools","round":"$22M Series A · Apr 2026","founded":"2025","founders":"Abhinav Sinha · Vamshidhar Reddy · Abhijeet Singh","location":"Bengaluru · Singapore","investors":"Greenoaks · RTP Global · Unicorn India Ventures"}'::jsonb
from public.app_owner o
where not exists (select 1 from public.private_companies c where c.user_id = o.user_id and c.name = 'Nava');
