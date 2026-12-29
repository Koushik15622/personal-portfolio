import React from 'react';
import { Container, Row, Col, Tab, Nav } from "react-bootstrap";
import shortenerImage from "../assets/img/url-shortener.png";
import foundryImage from "../assets/img/fhir-foundry.png";
import { ProjectCard } from "./ProjectCard";
import maqSoftware from "../assets/img/maq-software.png";
import protecGlobal from "../assets/img/protec-global.png";
import ceroMobility from "../assets/img/cero-smart-mobility.png";
import universityOfTampa from "../assets/img/university-of-tampa.png";
import inventArtificial from "../assets/img/invent-artificial.png";
import cmr from "../assets/img/cmr.png";
import { FederationMark } from "./ResearchMarks";
import websiteOsint from "../assets/img/website-osint.png";
import mern from "../assets/img/mern.png";
import java from "../assets/img/java.png";
import 'animate.css';
import TrackVisibility from 'react-on-screen';

export const Background = () => {

  const companies = [
    {
      title: "AI Software Engineer",
      description: "Tampa, USA | 06/2025 - Present",
      imgUrl: inventArtificial,
    },
    {
      title: "Graduate Student Assistant",
      description: "Tampa, USA | 04/2024 - 05/2025",
      imgUrl: universityOfTampa,
    },
    {
      title: "Software Developer",
      description: "Hyderabad, India | 07/2023 - 11/2023",
      imgUrl: ceroMobility,
    },
    {
      title: "Software Developer",
      description: "Hyderabad, India | 06/2022 - 06/2023",
      imgUrl: protecGlobal,
    },
    {
      title: "Associate Software Engineer",
      description: "Hyderabad,India | 09/2021 - 06/2022",
      imgUrl: maqSoftware,
    }
  ];

  const education = [
    {
      title: "Master's in Cybersecurity",
      description: "Graduated with a CGPA of 3.9/4.0",
      imgUrl: universityOfTampa,
    },
    {
      title: "Bachelor's in Computer Science & Engineering",
      description: "Graduated with a CGPA of 3.8/4.0",
      imgUrl: cmr,
    }
  ];

  const projects = [
    {
      title: "FHIR Foundry · Interactive demo",
      description: "Generate synthetic patients and evaluate AI medical coding",
      href: "/projects/fhir-foundry",
      imgUrl: foundryImage,
    },
    {
      title: "Website OSINT",
      description: "Explore domain records and website technologies",
      imgUrl: websiteOsint,
      href: "/projects/site-insights",
    },
    {
      title: "URL shortener",
      description: "Open project",
      imgUrl: shortenerImage,
      href: "/projects/url-shortener",
    },
    {
      title: "Federated Triage",
      description: "Can security teams train a shared model to flag urgent alerts while keeping cloud logs local?",
      Mark: FederationMark,
      href: "/blogs/cloud-security-triage",
    },
    {
      title: "Individual Project",
      description: "Ecommerce Platform with Multi-User Support",
      imgUrl: mern,
    },
    {
      title: "Freelance Development Project",
      description: "AUTO-MCP IDE for IC-processor Programming",
      imgUrl: java,
    }
  ];

return (
    <section className="project" id="background">
      <Container>
        <Row>
          <Col size={12}>
            <TrackVisibility>
              {({ isVisible }) =>
                <div className={isVisible ? "animate__animated animate__fadeIn" : ""}>
                  <span id="projects" />
                  <h2>Professional Background</h2>
                  <br></br>
                  <br></br>
                  <Tab.Container id="projects-tabs" defaultActiveKey={window.location.hash === "#projects" ? "third" : "first"}>
                    <Nav variant="pills" className="nav-pills mb-5 justify-content-center align-items-center" id="pills-tab">
                      <Nav.Item>
                        <Nav.Link eventKey="first">Work <br></br>Experience</Nav.Link>
                      </Nav.Item>
                      <Nav.Item>
                        <Nav.Link eventKey="second">Academic <br></br>Journey</Nav.Link>
                      </Nav.Item>
                      <Nav.Item>
                        <Nav.Link eventKey="third">Projects <br></br>&amp; Research </Nav.Link>
                      </Nav.Item>
                    </Nav>
                    <Tab.Content id="slideInUp" className={isVisible ? "animate__animated animate__slideInUp" : ""}>
                      <Tab.Pane eventKey="first">
                        <Row>
                          {
                            companies.map((company, index) => {
                              return (
                                <ProjectCard
                                  key={index}
                                  {...company}
                                />
                              )
                            })
                          }
                        </Row>
                      </Tab.Pane>
                      <Tab.Pane eventKey="second">
                        <Row>
                          {
                            education.map((edu, index) => {
                              return (
                                <ProjectCard
                                  key={index}
                                  {...edu}
                                />
                              )
                            })
                          }
                        </Row>
                      </Tab.Pane>
                      <Tab.Pane eventKey="third">
                        <Row>
                          {
                            projects.map((project, index) => {
                              return (
                                <ProjectCard
                                  key={index}
                                  {...project}
                                />
                              )
                            })
                          }
                        </Row>
                      </Tab.Pane>
                    </Tab.Content>
                  </Tab.Container>
                </div>}
            </TrackVisibility>
          </Col>
        </Row>
      </Container>
    </section>
  )
}
