import { useState } from "react";
import 'bootstrap/scss/bootstrap.scss';
import './App.css';
import { NavBar } from "./components/NavBar";
import { Banner } from "./components/Banner";
import { Skills } from "./components/Skills";
import { Background } from "./components/Background";
import { Footer } from "./components/Footer";

import { UrlShortener } from "./components/UrlShortener";
import { SiteInsights } from "./components/SiteInsights";
import { Foundry } from "./foundry/Foundry";

const projects = {
  "/projects/site-insights": SiteInsights,
  "/projects/url-shortener": UrlShortener,
  "/projects/fhir-foundry": Foundry,
};

function App() {
  const Project = projects[window.location.pathname.replace(/\/$/, "")];
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("portfolio-theme") === "dark";
    } catch {
      return false;
    }
  });

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    try {
      localStorage.setItem("portfolio-theme", next ? "dark" : "light");
    } catch {
      // Browsers with storage disabled still support switching for this visit.
    }
  }

  return (
    <div className="App" data-theme={dark ? "dark" : "light"}>
      <NavBar dark={dark} toggleTheme={toggleTheme} />
      {Project ? <Project /> : (
        <>
          <Banner />
          <Skills />
          <Background />
        </>
      )}
      <Footer />
    </div>
  );
}

export default App;
