-- A stored signature of the board, used on letters the club issues. Like the logo it is a `file` row
-- (purpose `signature`), so the file sweep keeps its bytes; null = none. Unlike the logo it is never public:
-- a signature belongs on the documents the club writes, not on a page anyone can fetch.
alter table organization add column signature_file_id uuid references file(id);
