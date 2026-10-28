-- Fotos de capa e lombada (DATA_MODEL §4). Público para leitura: caminho com uuid, cacheável sem URL assinada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-images', 'book-images', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- escrita só na pasta do próprio usuário: {user_id}/{book_id}/{cover|spine}-{horário}.jpg
-- select também: o upload com upsert confere se o arquivo já existe
create policy "book-images own folder read" on storage.objects for select to authenticated
  using (bucket_id = 'book-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "book-images own folder write" on storage.objects for insert to authenticated
  with check (bucket_id = 'book-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "book-images own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'book-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "book-images own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'book-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
