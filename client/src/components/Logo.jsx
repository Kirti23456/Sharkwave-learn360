import React from "react";

const Logo = ({ className = "", width = 150 }) => {
  return (
    <img
      src="/sharkwave-logo.png"
      alt="Sharkwave"
      className={className}
      style={{
        width: `${width}px`,
        height: "auto",
        objectFit: "contain",
      }}
    />
  );
};

export default Logo;