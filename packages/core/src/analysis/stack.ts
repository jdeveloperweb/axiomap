import type { ExternalDependency } from '../domain/types.js';

/** A detected technology in the project's stack. */
export interface StackItem {
  name: string;
  category: string;
}

interface KnownTech {
  /** Match when an external dependency's package name starts with this prefix. */
  prefix: string;
  name: string;
  category: string;
}

/**
 * Curated map of external-dependency prefixes to friendly technology names.
 * Deterministic and offline — derived purely from the imports the analyzers
 * already extracted.
 */
const KNOWN: KnownTech[] = [
  // JVM
  { prefix: 'org.springframework.boot', name: 'Spring Boot', category: 'Framework' },
  { prefix: 'org.springframework', name: 'Spring', category: 'Framework' },
  { prefix: 'dev.langchain4j', name: 'LangChain4j', category: 'AI / LLM' },
  { prefix: 'jakarta.persistence', name: 'Jakarta Persistence (JPA)', category: 'Persistence' },
  { prefix: 'javax.persistence', name: 'JPA', category: 'Persistence' },
  { prefix: 'org.hibernate', name: 'Hibernate', category: 'Persistence' },
  { prefix: 'lombok', name: 'Lombok', category: 'Tooling' },
  { prefix: 'com.fasterxml.jackson', name: 'Jackson', category: 'Serialization' },
  { prefix: 'com.fasterxml', name: 'Jackson', category: 'Serialization' },
  { prefix: 'io.micrometer', name: 'Micrometer', category: 'Observability' },
  { prefix: 'org.apache.tika', name: 'Apache Tika', category: 'Library' },
  { prefix: 'org.junit', name: 'JUnit', category: 'Testing' },
  { prefix: 'org.mockito', name: 'Mockito', category: 'Testing' },
  { prefix: 'reactor.core', name: 'Project Reactor', category: 'Async' },
  // JS / TS
  { prefix: 'react-dom', name: 'React', category: 'Frontend' },
  { prefix: 'react', name: 'React', category: 'Frontend' },
  { prefix: 'next', name: 'Next.js', category: 'Framework' },
  { prefix: 'vue', name: 'Vue', category: 'Frontend' },
  { prefix: '@angular', name: 'Angular', category: 'Frontend' },
  { prefix: 'svelte', name: 'Svelte', category: 'Frontend' },
  { prefix: 'vite', name: 'Vite', category: 'Build' },
  { prefix: 'tailwindcss', name: 'Tailwind CSS', category: 'Styling' },
  { prefix: 'express', name: 'Express', category: 'Backend' },
  { prefix: 'fastify', name: 'Fastify', category: 'Backend' },
  { prefix: '@nestjs', name: 'NestJS', category: 'Framework' },
  { prefix: 'zod', name: 'Zod', category: 'Validation' },
  { prefix: 'prisma', name: 'Prisma', category: 'Persistence' },
  { prefix: '@prisma', name: 'Prisma', category: 'Persistence' },
  // Python
  { prefix: 'django', name: 'Django', category: 'Framework' },
  { prefix: 'flask', name: 'Flask', category: 'Framework' },
  { prefix: 'fastapi', name: 'FastAPI', category: 'Framework' },
  { prefix: 'pydantic', name: 'Pydantic', category: 'Validation' },
  { prefix: 'sqlalchemy', name: 'SQLAlchemy', category: 'Persistence' },
  { prefix: 'langchain', name: 'LangChain', category: 'AI / LLM' },
  { prefix: 'pandas', name: 'pandas', category: 'Data' },
  { prefix: 'numpy', name: 'NumPy', category: 'Data' },
  { prefix: 'pytest', name: 'pytest', category: 'Testing' },
];

/**
 * Detects the technology stack from the analyzed external dependencies. Returns
 * a de-duplicated, deterministic list sorted by category then name.
 */
export function detectStack(
  externalDependencies: readonly ExternalDependency[],
): StackItem[] {
  const found = new Map<string, StackItem>();
  for (const dep of externalDependencies) {
    for (const tech of KNOWN) {
      if (dep.packageName === tech.prefix || dep.packageName.startsWith(`${tech.prefix}.`) ||
          dep.packageName.startsWith(`${tech.prefix}/`)) {
        found.set(tech.name, { name: tech.name, category: tech.category });
        break;
      }
    }
  }
  return [...found.values()].sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
}
