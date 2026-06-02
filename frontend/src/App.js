import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Analyze from "./pages/Analyze";
import Result from "./pages/Result";
import History from "./pages/History";
import Insights from "./pages/Insights";
import HealthImpact from "./pages/HealthImpact";
import Reminder from "./pages/Reminder";
import Chat from "./pages/Chat";
import Metrics from "./pages/Metrics";
import Profile from "./pages/Profile";
import AppShell from "./components/AppShell";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<AppShell><Dashboard /></AppShell>} />
        <Route path="/analyze" element={<AppShell><Analyze /></AppShell>} />
        <Route path="/result" element={<AppShell><Result /></AppShell>} />
        <Route path="/history" element={<AppShell><History /></AppShell>} />
        <Route path="/insights" element={<AppShell><Insights /></AppShell>} />
        <Route path="/health-impact" element={<AppShell><HealthImpact /></AppShell>} />
        <Route path="/reminder" element={<AppShell><Reminder /></AppShell>} />
        <Route path="/chat" element={<AppShell><Chat /></AppShell>} />
        <Route path="/assistant" element={<AppShell><Chat /></AppShell>} />
        <Route path="/metrics" element={<AppShell><Metrics /></AppShell>} />
        <Route path="/profile" element={<AppShell><Profile /></AppShell>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
