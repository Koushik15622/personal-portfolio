import { Container, Row, Col } from "react-bootstrap";
import logo from "../assets/img/portfolio-logo.png";
import linkedin from "../assets/img/linkedin.svg";
import facebook from "../assets/img/facebook.svg";
import github from "../assets/img/github.svg";

export const Footer = () => {
  return (
    <footer className="footer">
      <Container>
        <Row className="align-items-center">
          <Col size={12} sm={6}>
            <img src={logo} alt="Logo" />
          </Col>
          <Col size={12} sm={6} className="text-center text-sm-end">
            <div className="social-icon">
              <a href="https://www.linkedin.com/in/koushik-pln-0b84911a4/"><img src={linkedin} alt="LinkedIn" /></a>
              <a href="https://www.facebook.com/koushik.pln.1"><img src={facebook} alt="Facebook" /></a>
              <a href="https://github.com/Koushik15622/"><img src={github} alt="GitHub" /></a>
            </div>
            <p>Copyright 2022. All Rights Reserved</p>
          </Col>
        </Row>
      </Container>
    </footer>
  )
}
