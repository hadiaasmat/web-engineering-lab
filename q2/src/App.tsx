import { useState } from 'react';
import type { Book } from './types';
import BookRow from './BookRow';
import './App.css';

const books: Book[] = [
  { id: 1, title: 'Clean Code', author: 'Robert C. Martin' },
  { id: 2, title: 'Eloquent JavaScript', author: 'Marijn Haverbeke' },
  { id: 3, title: "Don't Make Me Think", author: 'Steve Krug' },
];

function App() {
  const [borrowedIds, setBorrowedIds] = useState<number[]>([]);

  const handleToggle = (id: number) => {
    setBorrowedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <main>
      <h1>Library Book Tracker</h1>
      <p>{borrowedIds.length} of {books.length} books borrowed.</p>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Author</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {books.map((book) => (
            <BookRow
              key={book.id}
              book={book}
              borrowed={borrowedIds.includes(book.id)}
              onToggle={handleToggle}
            />
          ))}
        </tbody>
      </table>
    </main>
  );
}

export default App;