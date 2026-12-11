import { notebookControls } from "./api";
import "../writing/main";
window.notebook = notebookControls;
declare global {
  interface Window {
    notebook: typeof notebookControls;
  }
}
