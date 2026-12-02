import type { ReactNode } from "react";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ icon, title, children, action, className = "" }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center border border-dashed border-rule-strong px-6 py-10 text-center ${className}`}>
      {icon && <div className="mb-3 text-mute">{icon}</div>}
      <h2 className="text-xl">{title}</h2>
      {children && <p className="mt-1.5 max-w-md text-mute">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
