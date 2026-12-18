import React from 'react';

export function SimpleTable({ headers, rows }) {
  return (
    <div className="bg-white rounded-2xl shadow-xl overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gradient-to-r from-primario-700 to-acento-700 text-white">
          <tr>{headers.map((h) => <th key={h} className="px-4 py-3 text-left font-bold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-primario-50'}>
              {row.map((cell, i) => <td key={i} className="px-4 py-3 text-gray-700">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
