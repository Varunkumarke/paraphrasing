import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from "react-router-dom";
import { useState, useRef } from "react";
import axios from "axios";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleLogin = async () => {
    try {
      const res = await axios.post("http://localhost:5000/login", { username, password });
      localStorage.setItem("token", res.data.token);
      navigate("/home");
    } catch (err) {
      alert("Credentials not found! Please Signup first");
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h2 className="title">Login</h2>
        <input
          className="input"
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="input"
          placeholder="Password"
          type="password"
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="actions">
          <button className="btn primary" onClick={handleLogin}>Login</button>
          <button className="btn" onClick={() => navigate("/signup")}>Go to Signup</button>
        </div>
      </div>
    </div>
  );
}

function Signup() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSignup = async () => {
    try {
      await axios.post("http://localhost:5000/signup", { username, password });
      alert("Signup successful, now login!");
      navigate("/login");
    } catch {
      alert("Signup failed!");
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h2 className="title">Signup</h2>
        <input
          className="input"
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="input"
          placeholder="Password"
          type="password"
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="actions">
          <button className="btn primary" onClick={handleSignup}>Create Account</button>
          <button className="btn" onClick={() => navigate("/login")}>Back to Login</button>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const [sentence, setSentence] = useState("");
  const [list, setList] = useState([]);
  const [highlightedTexts, setHighlightedTexts] = useState([]);
  const [manualHighlights, setManualHighlights] = useState([]);
  const [paraphrases, setParaphrases] = useState([]);
  const [selectedParaphrase, setSelectedParaphrase] = useState(null);
  const [quickText, setQuickText] = useState("");
  const sentenceRefs = useRef({});
  const token = localStorage.getItem("token");

  const applyHighlights = (sentence, sentenceId) => {
    let highlighted = sentence;
    const manualForSentence = manualHighlights.filter(m => m.sentenceId === sentenceId);
    manualForSentence.forEach(({ text }) => {
      const regex = new RegExp(`\\b${text}\\b`, 'gi');
      highlighted = highlighted.replace(new RegExp(`<mark[^>]*>${text}</mark>`, 'gi'), text);
      highlighted = highlighted.replace(regex, `<mark style="background-color: yellow;">$&</mark>`);
    });
    return highlighted;
  };

  const addSentence = async () => {
    try {
      const res = await axios.post(
        "http://localhost:5000/sentence",
        { sentence },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSentence("");
      const displaySentence = applyHighlights(res.data.sentence, res.data._id);
      setList(prev => [...prev, { ...res.data, originalSentence: res.data.sentence, displaySentence }]);
    } catch {
      alert("Error adding sentence");
    }
  };

  const fetchSentences = async () => {
    try {
      const res = await axios.get("http://localhost:5000/sentence", {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchManualHighlights();
      setList(res.data.map(item => ({
        ...item,
        originalSentence: item.sentence,
        displaySentence: applyHighlights(item.sentence, item._id)
      })));
    } catch {
      alert("Error fetching sentences");
    }
  };

  const fetchManualHighlights = async () => {
    try {
      const res = await axios.get("http://localhost:5000/highlight", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setManualHighlights(res.data);
      setParaphrases(res.data);
    } catch {
      alert("Error fetching highlights");
    }
  };

  const deleteSentence = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/sentence/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setList(prev => prev.filter(item => item._id !== id));
      setManualHighlights(prev => prev.filter(m => m.sentenceId !== id));
    } catch {
      alert("Error deleting sentence");
    }
  };

  const getQuickParaphrase = async () => {
    if (!quickText.trim()) return;
    try {
      const response = await axios.post(
        "http://localhost:5000/paraphrase",
        { text: quickText },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const paraphrase = {
        highlighted_text: response.data.original,
        paraphrase: response.data.paraphrase,
        sentence_id: 'quick'
      };

      setSelectedParaphrase(paraphrase);
      setQuickText("");
    } catch {
      alert("Error getting paraphrase");
    }
  };

  const handleHighlight = async (id) => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const sentenceEl = sentenceRefs.current[id];
      if (sentenceEl && sentenceEl.contains(range.commonAncestorContainer)) {
        const selectedText = selection.toString().trim();
        if (selectedText) {
          const item = list.find(li => li._id === id);
          if (item) {
            let newDisplaySentence = item.displaySentence.replace(new RegExp(`<mark[^>]*>${selectedText}</mark>`, 'gi'), selectedText);
            newDisplaySentence = newDisplaySentence.replace(selectedText, `<mark style="background-color: yellow;">${selectedText}</mark>`);
            setList(prev => prev.map(li => li._id === id ? { ...li, displaySentence: newDisplaySentence } : li));
            setManualHighlights(prev => [...prev, { sentenceId: id, text: selectedText }]);
            setHighlightedTexts(prev => [...prev, selectedText]);

            try {
              const response = await axios.post(
                "http://localhost:5000/highlight",
                { sentence_id: id, highlighted_text: selectedText },
                { headers: { Authorization: `Bearer ${token}` } }
              );

              const newParaphrase = {
                highlighted_text: selectedText,
                paraphrase: response.data.paraphrase,
                sentence_id: id
              };
              setParaphrases(prev => [...prev, newParaphrase]);
              setSelectedParaphrase(newParaphrase);
            } catch {
              alert("Error saving highlight");
            }
            selection.removeAllRanges();
          }
        }
      }
    }
  };

  return (
    <div className="page" style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
      <div className="card" style={{ flex: 1 }}>
        <h2 className="title">Add a Sentence</h2>
        <div className="row">
          <input
            className="input"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder="Type here..."
          />
          <button className="btn primary" onClick={addSentence}>Add</button>
          <button className="btn" onClick={fetchSentences}>Show All</button>
        </div>

        <ul className="list">
          {list.map((item) => (
            <li className="list-item" key={item._id}>
              <span
                className="sentence"
                ref={el => sentenceRefs.current[item._id] = el}
                dangerouslySetInnerHTML={{ __html: item.displaySentence }}
              />
              <button className="btn highlight" onClick={() => handleHighlight(item._id)}>Highlight</button>
              <button className="btn delete" onClick={() => deleteSentence(item._id)}>Delete</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="card" style={{ flex: 1 }}>
        <h2 className="title">Highlighted Texts & Paraphrases</h2>

        {/* Quick Paraphrase */}
        <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#666' }}>🔍 Quick Paraphrase Any Text</h4>
          <div className="row">
            <input
              className="input"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Type any text..."
              style={{ flex: 1, margin: 0 }}
            />
            <button className="btn primary" onClick={getQuickParaphrase}>
              Paraphrase
            </button>
          </div>
        </div>

        {selectedParaphrase && (
          <div className="explanation-panel">
            <h3 className="explanation-title">💡 Text Paraphrase</h3>
            <div className="explanation-text">
              <strong>Original:</strong> "{selectedParaphrase.highlighted_text}"
            </div>
            <div className="explanation-text">
              <strong>Paraphrase:</strong> {selectedParaphrase.paraphrase}
            </div>
            <button 
              className="btn" 
              onClick={() => setSelectedParaphrase(null)}
              style={{ marginTop: '15px' }}
            >
              ✕ Close
            </button>
          </div>
        )}

        <ul className="list">
          {paraphrases.map((item, index) => (
            <li key={index} className="list-item highlighted-item" 
                onClick={() => setSelectedParaphrase(item)}>
              <div style={{ flex: 1 }}>
                <strong>"{item.highlighted_text}"</strong>
                <div className="text-preview">
                  {item.paraphrase || 'Click for paraphrase'}
                </div>
              </div>
              <span style={{ fontSize: '12px', color: '#999' }}>📝</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/home" element={<Home />} />
      </Routes>
    </Router>
  );
}



// import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from "react-router-dom";
// import { useState, useRef } from "react";
// import axios from "axios";

// // ✅ Centralized API instance
// const API = axios.create({
//   baseURL: "http://127.0.0.1:5000",
// });

// // ✅ Automatically attach token if present
// API.interceptors.request.use((config) => {
//   const token = localStorage.getItem("token");
//   if (token) {
//     config.headers.Authorization = `Bearer ${token}`;
//   }
//   return config;
// });

// function Login() {
//   const [username, setUsername] = useState("");
//   const [password, setPassword] = useState("");
//   const navigate = useNavigate();

//   const handleLogin = async () => {
//     try {
//       const res = await API.post("/login", { username, password });
//       localStorage.setItem("token", res.data.token);
//       navigate("/home");
//     } catch (err) {
//       console.error("Login error:", err.response?.data || err.message);
//       alert("Credentials not found! Please Signup first");
//     }
//   };

//   return (
//     <div className="page">
//       <div className="card">
//         <h2 className="title">Login</h2>
//         <input className="input" placeholder="Username" onChange={(e) => setUsername(e.target.value)} />
//         <input className="input" placeholder="Password" type="password" onChange={(e) => setPassword(e.target.value)} />
//         <div className="actions">
//           <button className="btn primary" onClick={handleLogin}>Login</button>
//           <button className="btn" onClick={() => navigate("/signup")}>Go to Signup</button>
//         </div>
//       </div>
//     </div>
//   );
// }

// function Signup() {
//   const [username, setUsername] = useState("");
//   const [password, setPassword] = useState("");
//   const navigate = useNavigate();

//   const handleSignup = async () => {
//     try {
//       await API.post("/signup", { username, password });
//       alert("Signup successful, now login!");
//       navigate("/login");
//     } catch (err) {
//       console.error("Signup error:", err.response?.data || err.message);
//       alert("Signup failed!");
//     }
//   };

//   return (
//     <div className="page">
//       <div className="card">
//         <h2 className="title">Signup</h2>
//         <input className="input" placeholder="Username" onChange={(e) => setUsername(e.target.value)} />
//         <input className="input" placeholder="Password" type="password" onChange={(e) => setPassword(e.target.value)} />
//         <div className="actions">
//           <button className="btn primary" onClick={handleSignup}>Create Account</button>
//           <button className="btn" onClick={() => navigate("/login")}>Back to Login</button>
//         </div>
//       </div>
//     </div>
//   );
// }

// function Home() {
//   const [sentence, setSentence] = useState("");
//   const [list, setList] = useState([]);
//   const [manualHighlights, setManualHighlights] = useState([]);
//   const [paraphrases, setParaphrases] = useState([]);
//   const [selectedParaphrase, setSelectedParaphrase] = useState(null);
//   const [quickText, setQuickText] = useState("");
//   const sentenceRefs = useRef({});

//   const applyHighlights = (sentence, sentenceId) => {
//     let highlighted = sentence;
//     const manualForSentence = manualHighlights.filter(m => m.sentenceId === sentenceId);
//     manualForSentence.forEach(({ text }) => {
//       const regex = new RegExp(`\\b${text}\\b`, 'gi');
//       highlighted = highlighted.replace(new RegExp(`<mark[^>]*>${text}</mark>`, 'gi'), text);
//       highlighted = highlighted.replace(regex, `<mark style="background-color: yellow;">$&</mark>`);
//     });
//     return highlighted;
//   };

//   const addSentence = async () => {
//     try {
//       const res = await API.post("/sentence", { sentence });
//       setSentence("");
//       const displaySentence = applyHighlights(res.data.sentence, res.data._id);
//       setList(prev => [...prev, { ...res.data, originalSentence: res.data.sentence, displaySentence }]);
//     } catch (err) {
//       console.error("Add sentence error:", err.response?.data || err.message);
//       alert("Error adding sentence");
//     }
//   };

//   const fetchSentences = async () => {
//     try {
//       const res = await API.get("/sentence");
//       await fetchManualHighlights();
//       setList(res.data.map(item => ({
//         ...item,
//         originalSentence: item.sentence,
//         displaySentence: applyHighlights(item.sentence, item._id)
//       })));
//     } catch (err) {
//       console.error("Fetch sentences error:", err.response?.data || err.message);
//       alert("Error fetching sentences");
//     }
//   };

//   const fetchManualHighlights = async () => {
//     try {
//       const res = await API.get("/highlight");
//       setManualHighlights(res.data);
//       setParaphrases(res.data);
//     } catch (err) {
//       console.error("Fetch highlights error:", err.response?.data || err.message);
//       alert("Error fetching highlights");
//     }
//   };

//   const deleteSentence = async (id) => {
//     try {
//       await API.delete(`/sentence/${id}`);
//       setList(prev => prev.filter(item => item._id !== id));
//       setManualHighlights(prev => prev.filter(m => m.sentenceId !== id));
//     } catch (err) {
//       console.error("Delete sentence error:", err.response?.data || err.message);
//       alert("Error deleting sentence");
//     }
//   };

//   const getQuickParaphrase = async () => {
//     if (!quickText.trim()) return;
//     try {
//       const res = await API.post("/paraphrase", { text: quickText });
//       const paraphrase = {
//         highlighted_text: res.data.original,
//         paraphrase: res.data.paraphrase,
//         sentence_id: 'quick'
//       };
//       setSelectedParaphrase(paraphrase);
//       setQuickText("");
//     } catch (err) {
//       console.error("Quick paraphrase error:", err.response?.data || err.message);
//       alert("Error getting paraphrase");
//     }
//   };

//   const handleHighlight = async (id) => {
//     const selection = window.getSelection();
//     if (selection.rangeCount > 0) {
//       const range = selection.getRangeAt(0);
//       const sentenceEl = sentenceRefs.current[id];
//       if (sentenceEl && sentenceEl.contains(range.commonAncestorContainer)) {
//         const selectedText = selection.toString().trim();
//         if (selectedText) {
//           const item = list.find(li => li._id === id);
//           if (item) {
//             let newDisplaySentence = item.displaySentence.replace(new RegExp(`<mark[^>]*>${selectedText}</mark>`, 'gi'), selectedText);
//             newDisplaySentence = newDisplaySentence.replace(selectedText, `<mark style="background-color: yellow;">${selectedText}</mark>`);
//             setList(prev => prev.map(li => li._id === id ? { ...li, displaySentence: newDisplaySentence } : li));
//             setManualHighlights(prev => [...prev, { sentenceId: id, text: selectedText }]);

//             try {
//               const res = await API.post("/highlight", { sentence_id: id, highlighted_text: selectedText });
//               const newParaphrase = {
//                 highlighted_text: selectedText,
//                 paraphrase: res.data.paraphrase,
//                 sentence_id: id
//               };
//               setParaphrases(prev => [...prev, newParaphrase]);
//               setSelectedParaphrase(newParaphrase);
//             } catch (err) {
//               console.error("Highlight error:", err.response?.data || err.message);
//               alert("Error saving highlight");
//             }
//             selection.removeAllRanges();
//           }
//         }
//       }
//     }
//   };

//   return (
//     <div className="page" style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
//       <div className="card" style={{ flex: 1 }}>
//         <h2 className="title">Add a Sentence</h2>
//         <div className="row">
//           <input className="input" value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="Type here..." />
//           <button className="btn primary" onClick={addSentence}>Add</button>
//           <button className="btn" onClick={fetchSentences}>Show All</button>
//         </div>

//         <ul className="list">
//           {list.map((item) => (
//             <li className="list-item" key={item._id}>
//               <span className="sentence" ref={el => sentenceRefs.current[item._id] = el} dangerouslySetInnerHTML={{ __html: item.displaySentence }} />
//               <button className="btn highlight" onClick={() => handleHighlight(item._id)}>Highlight</button>
//               <button className="btn delete" onClick={() => deleteSentence(item._id)}>Delete</button>
//             </li>
//           ))}
//         </ul>
//       </div>

//       <div className="card" style={{ flex: 1 }}>
//         <h2 className="title">Highlighted Texts & Paraphrases</h2>

//         {/* Quick Paraphrase */}
//         <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
//           <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#666' }}>🔍 Quick Paraphrase Any Text</h4>
//           <div className="row">
//             <input className="input" value={quickText} onChange={(e) => setQuickText(e.target.value)} placeholder="Type any text..." style={{ flex: 1, margin: 0 }} />
//             <button className="btn primary" onClick={getQuickParaphrase}>Paraphrase</button>
//           </div>
//         </div>

//         {selectedParaphrase && (
//           <div className="explanation-panel">
//             <h3 className="explanation-title">💡 Text Paraphrase</h3>
//             <div className="explanation-text"><strong>Original:</strong> "{selectedParaphrase.highlighted_text}"</div>
//             <div className="explanation-text"><strong>Paraphrase:</strong> {selectedParaphrase.paraphrase}</div>
//             <button className="btn" onClick={() => setSelectedParaphrase(null)} style={{ marginTop: '15px' }}>✕ Close</button>
//           </div>
//         )}

//         <ul className="list">
//           {paraphrases.map((item, index) => (
//             <li key={index} className="list-item highlighted-item" onClick={() => setSelectedParaphrase(item)}>
//               <div style={{ flex: 1 }}>
//                 <strong>"{item.highlighted_text}"</strong>
//                 <div className="text-preview">{item.paraphrase || 'Click for paraphrase'}</div>
//               </div>
//               <span style={{ fontSize: '12px', color: '#999' }}>📝</span>
//             </li>
//           ))}
//         </ul>
//       </div>
//     </div>
//   );
// }

// export default function App() {
//   return (
//     <Router>
//       <Routes>
//         <Route path="/" element={<Navigate to="/login" replace />} />
//         <Route path="/login" element={<Login />} />
//         <Route path="/signup" element={<Signup />} />
//         <Route path="/home" element={<Home />} />
//       </Routes>
//     </Router>
//   );
// }
