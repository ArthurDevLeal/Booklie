-- Fotos da lojinha sem fundo (produto "flutuando"): o bucket passa a aceitar WebP e PNG, que têm transparência.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png'] where id = 'book-images';
