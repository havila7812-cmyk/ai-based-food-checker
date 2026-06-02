import React from "react";

function Snow() {
  const flakes = Array.from({ length: 42 });

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden="true">
      {flakes.map((_, i) => (
        <span
          key={i}
          className="snowflake-fall-item"
          style={{
            left: `${(i * 2.2) % 100}%`,
            animationDelay: `${(i * 0.28) % 8}s`,
            animationDuration: `${4 + (i % 8)}s`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

export default Snow;
