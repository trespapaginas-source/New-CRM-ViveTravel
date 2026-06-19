---
name: react-best-practices
description: Best practices for React and frontend development. Use when writing React components, custom hooks, or layouts.
---
# React Best Practices Skill

This skill guides the agent in developing performant, modular, and visually exceptional React components using TypeScript and Vanilla CSS.

## Architecture and Structure
1. **Separation of Concerns**: Keep components lightweight. Separate UI presentation from business logic by extracting logic into custom hooks (e.g., `useBookings`, `useFinancials`).
2. **Component Types**: Use functional components with explicit `React.FC` or parameter destructuring with TypeScript types for props.
3. **Folder Structure**:
    *   `src/components/`: Reusable UI elements (Buttons, Tables, Modals, Inputs).
    *   `src/hooks/`: Custom stateful logic.
    *   `src/views/` or `src/pages/`: Page-level components.
    *   `src/context/`: Global contexts (e.g., Authentication, App Theme).
    *   `src/styles/`: Global variables and design system tokens.

## State Management and Performance
1. **Minimize Re-renders**:
    *   Avoid storing computed state (e.g., derived financial totals). Instead, calculate them on-the-fly or memoize them using `useMemo` if the calculation is expensive.
    *   Use `useCallback` when passing functions to memoized child components to prevent unnecessary re-rendering.
2. **Context Usage**: Use React Context sparingly for truly global data (like User Auth or Theme). For complex local layouts, manage state locally or use local reducers.
3. **Data Fetching**: Encapsulate Supabase fetching inside React hooks, handling `loading`, `error`, and `data` states explicitly.

## Visual Design and Styling (Vanilla CSS)
1. **CSS Modules**: Prefer CSS modules (`Component.module.css`) to prevent global style leakage and maintain modularity.
2. **Aesthetic Principles**:
    *   **Color Systems**: Use CSS Variables (variables like `--color-primary`, `--color-background`) defined in a global theme file. Avoid raw hex values in individual component styles.
    *   **Typography**: Maintain a consistent typographic hierarchy using modern, premium sans-serif fonts.
    *   **Transitions**: Apply smooth, subtle transitions (`all 0.2s ease`) on interactive states (hovers, focus, active states).
    *   **Glassmorphism and Gradients**: Utilize subtle backdrop filters (`backdrop-filter: blur(10px)`) and beautiful linear gradients to give a premium, state-of-the-art enterprise feel.
