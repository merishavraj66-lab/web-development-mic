// Researched dataset of FREE / entry-friendly Microsoft Learn certifications
// grouped by domain, in prerequisite order.
// Source: https://learn.microsoft.com/en-us/credentials/certifications/

const domains = {
  cloud: {
    name: "Cloud",
    certs: [
      {
        id: "az900",
        name: "AZ-900: Azure Fundamentals",
        prereq: null,
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/"
      },
      {
        id: "az104",
        name: "AZ-104: Azure Administrator Associate",
        prereq: "az900",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-administrator/"
      },
      {
        id: "az204",
        name: "AZ-204: Azure Developer Associate",
        prereq: "az104",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-developer/"
      },
      {
        id: "az305",
        name: "AZ-305: Azure Solutions Architect Expert",
        prereq: "az204",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-solutions-architect/"
      }
    ]
  },

  aidata: {
    name: "AI / Data",
    certs: [
      {
        id: "dp900",
        name: "DP-900: Azure Data Fundamentals",
        prereq: null,
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-data-fundamentals/"
      },
      {
        id: "ai900",
        name: "AI-900: Azure AI Fundamentals",
        prereq: null,
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/"
      },
      {
        id: "dp100",
        name: "DP-100: Azure Data Scientist Associate",
        prereq: "dp900",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-data-scientist/"
      },
      {
        id: "ai102",
        name: "AI-102: Azure AI Engineer Associate",
        prereq: "ai900",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-engineer/"
      }
    ]
  },

  security: {
    name: "Security",
    certs: [
      {
        id: "sc900",
        name: "SC-900: Security, Compliance, and Identity Fundamentals",
        prereq: null,
        link: "https://learn.microsoft.com/en-us/credentials/certifications/security-compliance-and-identity-fundamentals/"
      },
      {
        id: "sc200",
        name: "SC-200: Security Operations Analyst Associate",
        prereq: "sc900",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/security-operations-analyst/"
      },
      {
        id: "sc300",
        name: "SC-300: Identity and Access Administrator Associate",
        prereq: "sc900",
        link: "https://learn.microsoft.com/en-us/credentials/certifications/identity-and-access-administrator/"
      }
    ]
  }
};

module.exports = domains;
