import React from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home';
import WorkflowPage from './pages/WorkflowPage';
import { WorkflowProvider } from './store/workflowContext';
import logo from './logo.svg';
import './App.css';

function App() {
  return (
    <WorkflowProvider>
      <div className="App">
        <header className="App-header">
          <Link to="/">
            <img src={logo} className="App-logo" alt="logo" />
          </Link>
          <nav style={{ marginTop: '20px' }}>
            <Link to="/" className="App-link" style={{ marginRight: '20px' }}>
              Home
            </Link>
            <Link to="/workflow" className="App-link">
              Workflow
            </Link>
          </nav>
        </header>

        <main style={{ padding: '2rem' }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/workflow/*" element={<WorkflowPage />} />
          </Routes>
        </main>
      </div>
    </WorkflowProvider>
  );
}

export default App;
