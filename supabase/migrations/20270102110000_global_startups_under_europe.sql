-- The public pipeline has two lists, India and Europe. Modal, Partly and Vega sit under Europe.
update public.private_companies
set public_profile = public_profile || '{"region":"europe"}'::jsonb
where public_profile->>'region' = 'global';
