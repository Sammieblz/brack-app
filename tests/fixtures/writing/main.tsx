import { writingControls } from "./api";
import "../reading-session/main";
window.writing = writingControls;
declare global {
  interface Window {
    writing: typeof writingControls;
  }
}
