export async function fetchBookCandidates(term) {
  const normalized = term.trim();
  if (!normalized) return [];
  const isIsbn = /^\d{8,13}$/.test(normalized.replace(/[-\s]/g, ''));

  const mapGoogle = (item) => {
    const info = item?.volumeInfo || {};
    return {
      titulo: info.title || '',
      autor: (info.authors || []).join(', '),
      isbn: (info.industryIdentifiers || []).find((id) => id.type?.includes('ISBN'))?.identifier || '',
      categoria: (info.categories || []).join(', '),
      portada_url: info.imageLinks?.thumbnail || '',
    };
  };

  const mapOpenLibraryDoc = (doc) => ({
    titulo: doc.title || '',
    autor: (doc.author_name || []).join(', '),
    isbn: (doc.isbn || [])[0] || '',
    categoria: (doc.subject || []).slice(0, 3).join(', '),
    portada_url: (doc.isbn || [])[0] ? `https://covers.openlibrary.org/b/isbn/${doc.isbn[0]}-M.jpg` : '',
  });

  const googleUrl = isIsbn
    ? `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(normalized)}&maxResults=1`
    : `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(normalized)}&maxResults=5`;

  const googleRes = await fetch(googleUrl);
  if (googleRes.ok) {
    const googleJson = await googleRes.json();
    const googleItems = (googleJson.items || []).map(mapGoogle).filter((b) => b.titulo);
    if (googleItems.length) return googleItems.slice(0, 5);
  }

  const openUrl = isIsbn
    ? `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(normalized)}&format=json&jscmd=data`
    : `https://openlibrary.org/search.json?title=${encodeURIComponent(normalized)}&limit=5`;

  const openRes = await fetch(openUrl);
  if (!openRes.ok) return [];
  const openJson = await openRes.json();

  if (isIsbn) {
    const key = `ISBN:${normalized}`;
    const book = openJson[key];
    if (!book) return [];
    return [{
      titulo: book.title || '',
      autor: (book.authors || []).map((a) => a.name).join(', '),
      isbn: normalized,
      categoria: (book.subjects || []).map((s) => s.name).slice(0, 3).join(', '),
      portada_url: `https://covers.openlibrary.org/b/isbn/${normalized}-M.jpg`,
    }];
  }

  return (openJson.docs || []).slice(0, 5).map(mapOpenLibraryDoc).filter((b) => b.titulo);
}
