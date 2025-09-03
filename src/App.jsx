import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE_URL = 'http://localhost:5001/api';

function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [fileName, setFileName] = useState('');
  const [previewData, setPreviewData] = useState({
    summary: [],
    accounts: {},
    totals: {
      total_doc_curr: 0,
      total_local_curr: 0
    },
    account_count: 0,
    total_records: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('summary');
  const [selectedAccount, setSelectedAccount] = useState(null);

  // Step 1: Handle file selection
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setFileName(file.name);
      setJobId(null);
      setPreviewData({
        summary: [],
        accounts: {},
        totals: {
          total_doc_curr: 0,
          total_local_curr: 0
        },
        account_count: 0,
        total_records: 0
      });
      setError('');
      setActiveTab('summary');
      setSelectedAccount(null);
    }
  };

  // Step 2: Handle file upload and fetch the detailed preview
  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a file first.');
      return;
    }

    setIsLoading(true);
    setError('');
    setJobId(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const uploadResponse = await axios.post(`${API_BASE_URL}/upload`, formData);
      const currentJobId = uploadResponse.data.job_id;
      setJobId(currentJobId);

      // After successful upload, fetch the preview data
      const previewResponse = await axios.get(`${API_BASE_URL}/job/${currentJobId}/preview`);
      
      if (previewResponse.data) {
        setPreviewData(previewResponse.data);
        
        // If there are accounts, set the first one as selected by default
        const accountKeys = Object.keys(previewResponse.data.accounts || {});
        if (accountKeys.length > 0) {
          setSelectedAccount(accountKeys[0]);
        }
      }
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || 'An unknown error occurred.';
      setError(`Error: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Handle download
  const handleDownload = async () => {
    if (!jobId) return;

    setIsDownloading(true);
    setError('');
    
    try {
      const response = await axios.get(`${API_BASE_URL}/job/${jobId}/download`, {
        responseType: 'blob',
      });

      if (response.headers['content-type'] !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
          throw new Error('Server did not return an Excel file. Check server logs for errors.');
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Report_${fileName.replace(/\.[^/.]+$/, "")}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

    } catch (err) {
      setError(`Download failed: ${err.message}`);
    } finally {
      setIsDownloading(false);
    }
  };

  // Format currency values for display
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  // Render summary data table
  const renderSummaryTable = () => {
    if (!previewData.summary || previewData.summary.length === 0) {
      return <p>No summary data available.</p>;
    }
    
    return (
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Account</th>
              <th>Document Currency</th>
              <th>Local Currency</th>
              <th>Amount in doc. curr.</th>
              <th>Amount in local currency</th>
            </tr>
          </thead>
          <tbody>
            {previewData.summary.map((item, index) => (
              <tr key={index}>
                <td>{item.company}</td>
                <td>{item.account}</td>
                <td>{item.document_currency}</td>
                <td>{item.local_currency}</td>
                <td className="numeric">{formatCurrency(item.amount_doc_curr)}</td>
                <td className="numeric">{formatCurrency(item.amount_local_curr)}</td>
              </tr>
            ))}
            
          </tbody>
        </table>
      </div>
    );
  };

  // Render account selection dropdown
  const renderAccountSelector = () => {
    const accounts = Object.keys(previewData.accounts || {});
    
    if (accounts.length === 0) {
      return <p>No account data available.</p>;
    }
    
    return (
      <div className="account-selector">
        <label htmlFor="account-select">Select Account: </label>
        <select 
          id="account-select"
          value={selectedAccount || ''}
          onChange={(e) => setSelectedAccount(e.target.value)}
        >
          {accounts.map(account => (
            <option key={account} value={account}>{account}</option>
          ))}
        </select>
      </div>
    );
  };

  // Render account detail table
  const renderAccountDetailTable = () => {
    if (!selectedAccount || !previewData.accounts[selectedAccount]) {
      return <p>Select an account to view details.</p>;
    }
    
    const accountData = previewData.accounts[selectedAccount];
    
    if (accountData.length === 0) {
      return <p>No detail records for this account.</p>;
    }
    
    return (
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Document Date</th>
              <th>Document Currency</th>
              <th>Local Currency</th>
              <th>Amount in doc. curr.</th>
              <th>Amount in local currency</th>
              <th>Ageing (days)</th>
            </tr>
          </thead>
          <tbody>
            {accountData.map((item, index) => (
              <tr key={index}>
                <td>{item.company}</td>
                <td>{item.document_date ? new Date(item.document_date).toLocaleDateString() : 'N/A'}</td>
                <td>{item.document_currency}</td>
                <td>{item.local_currency}</td>
                <td className="numeric">{formatCurrency(item.amount_doc_curr)}</td>
                <td className="numeric">{formatCurrency(item.amount_local_curr)}</td>
                <td className="numeric">{item.doc_ageing !== null ? item.doc_ageing : 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">Showing {accountData.length} of possibly more records. Download the full report to see all data.</p>
      </div>
    );
  };

  return (
    <div className="container">
      <h1>Document Ageing Report Processor</h1>

      <div className="card upload-section">
        <h3>1. Upload Your Excel File</h3>
        <input type="file" accept=".xlsx, .xls" onChange={handleFileChange} />
        <button onClick={handleUpload} disabled={!selectedFile || isLoading} className="action-button">
          {isLoading ? 'Processing...' : 'Upload & Process'}
        </button>
      </div>
      
      {error && <div className="card error-message">{error}</div>}

      {jobId && (
        <div className="card results-section">
          <h3>2. Preview Report</h3>
          
          <div className="info-section">
            <div className="info-item">
              <span className="info-label">Total Accounts:</span> 
              <span className="info-value">{previewData.account_count}</span>
            </div>
            
          </div>

          <div className="tabs">
            <button 
              className={`tab ${activeTab === 'summary' ? 'active' : ''}`}
              onClick={() => setActiveTab('summary')}
            >
              Summary View
            </button>
            <button 
              className={`tab ${activeTab === 'accounts' ? 'active' : ''}`}
              onClick={() => setActiveTab('accounts')}
            >
              Account Details
            </button>
          </div>

          <div className="tab-content">
            {activeTab === 'summary' ? (
              renderSummaryTable()
            ) : (
              <>
                {renderAccountSelector()}
                {renderAccountDetailTable()}
              </>
            )}
          </div>

          <h3>3. Download Full Report</h3>
          <button onClick={handleDownload} disabled={isDownloading} className="download-button">
            {isDownloading ? 'Downloading...' : 'Download Final Report (.xlsx)'}
          </button>
        </div>
      )}
    </div>
  );
}

export default App;