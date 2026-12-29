import { useState, useEffect } from "react";
import { Navbar, Nav, Container } from "react-bootstrap";
import logo from '../assets/img/portfolio-logo.png';
import linkedin from '../assets/img/linkedin.svg';
import facebook from '../assets/img/facebook.svg';
import github from '../assets/img/github.svg';
import {
  BrowserRouter as Router
} from "react-router-dom";

export const NavBar = ({ dark, toggleTheme }) => {

  const [activeLink, setActiveLink] = useState(/^\/blogs(?:\/|$)/.test(window.location.pathname) ? 'blogs' : 'home');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 50) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    }

    window.addEventListener("scroll", onScroll);

    return () => window.removeEventListener("scroll", onScroll);
  }, [])

  const onUpdateActiveLink = (value) => {
    setActiveLink(value);
  }

  return (
    <Router>
      <Navbar variant={dark ? "dark" : "light"} expand="md" className={scrolled ? "scrolled" : ""}>
        <Container>
          <Navbar.Brand href="/">
            <img src={logo} alt="Logo" />
          </Navbar.Brand>
          <button type="button" className="theme-toggle" aria-label="Dark theme" aria-pressed={dark}
            title={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>
            <span aria-hidden="true">{dark ? "\u2600" : "\u263e"}</span>
          </button>
          <Navbar.Toggle aria-controls="basic-navbar-nav">
            <span className="navbar-toggler-icon"></span>
          </Navbar.Toggle>
          <Navbar.Collapse id="basic-navbar-nav">
            <Nav className="ms-auto">
              <Nav.Link href="/#home" className={activeLink === 'home' ? 'active navbar-link' : 'navbar-link'} onClick={() => onUpdateActiveLink('home')}>Home</Nav.Link>
              <Nav.Link href="/#skills" className={activeLink === 'skills' ? 'active navbar-link' : 'navbar-link'} onClick={() => onUpdateActiveLink('skills')}>Skills</Nav.Link>
              <Nav.Link href="/#background" className={activeLink === 'background' ? 'active navbar-link' : 'navbar-link'} onClick={() => onUpdateActiveLink('projects')}>Background</Nav.Link>
              <Nav.Link href="/blogs" active={activeLink === 'blogs'} className="navbar-link">Blogs</Nav.Link>
            </Nav>
            <span className="navbar-text">
              <div className="social-icon">
                <a href="https://www.linkedin.com/in/koushik-pln-0b84911a4/"><img src={linkedin} alt="LinkedIn" /></a>
                <a href="https://www.facebook.com/koushik.pln.1"><img src={facebook} alt="Facebook" /></a>
                <a href="https://github.com/Koushik15622/"><img src={github} alt="GitHub" /></a>
              </div>
            </span>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </Router>
  )
}
