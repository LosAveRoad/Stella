// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';
import { App } from './app';
import TestFacing from './test-facing';
import TestMovement from './test-movement';
import { WorldProvider } from 'koota/react';
import { world } from './world';

const path = window.location.pathname;

// Create root & render
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {path === '/test-facing' ? (
      <TestFacing />
    ) : path === '/test-movement' ? (
      <TestMovement />
    ) : (
      <WorldProvider world={world}>
        <App />
      </WorldProvider>
    )}
  </React.StrictMode>
);
