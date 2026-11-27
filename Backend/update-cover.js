// Usage: node update-cover.js <bookId> <imageUrlOrPath>
// Example: node update-cover.js 1 https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg
// Example: node update-cover.js 3 assets/covers/the-glass-algorithm.jpg

const db = require("./db");

const [, , bookId, coverUrl] = process.argv;

if (!bookId || !coverUrl) {
  console.log("Usage: node update-cover.js <bookId> <imageUrlOrPath>");
  process.exit(1);
}

const book = db.prepare("SELECT id, title FROM books WHERE id = ?").get(bookId);
if (!book) {
  console.log(`No book found with id ${bookId}. Run 'node -e "console.log(require('./db').prepare('SELECT id,title FROM books').all())"' to list ids.`);
  process.exit(1);
}

db.prepare("UPDATE books SET cover_url = ? WHERE id = ?").run(coverUrl, bookId);
console.log(`Updated cover for "${book.title}" (id ${bookId}) -> ${coverUrl}`);