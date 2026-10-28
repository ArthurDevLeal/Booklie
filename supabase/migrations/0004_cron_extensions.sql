-- Agendamento do lembrete (DATA_MODEL §5). O cron e os segredos do Vault são criados à mão, fora das migrations.
create extension if not exists pg_cron;
create extension if not exists pg_net;
