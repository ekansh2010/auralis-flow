import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type Panel = 'queue' | 'now-playing' | 'search' | 'shortcuts' | null;

interface PanelContextType {
  panel: Panel;
  setPanel: (panel: Panel) => void;
  togglePanel: (panel: Exclude<Panel, null>) => void;
}

const PanelContext = createContext<PanelContextType | undefined>(undefined);

/** Which overlay is open. Only one at a time. */
export const PanelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [panel, setPanel] = useState<Panel>(null);
  const togglePanel = useCallback((p: Exclude<Panel, null>) => setPanel(cur => (cur === p ? null : p)), []);
  const value = useMemo(() => ({ panel, setPanel, togglePanel }), [panel, togglePanel]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
};

export const usePanel = () => {
  const context = useContext(PanelContext);
  if (!context) throw new Error('usePanel must be used within a PanelProvider');
  return context;
};
