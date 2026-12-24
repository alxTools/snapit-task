// Runs the suites in one process. Some managed Windows sandboxes reject the
// piped child process used by `node --test`; this aggregator stays portable.
import './store.test.mjs'
import './github.test.mjs'
import './engine.test.mjs'
import './api.test.mjs'
import './bundle.test.mjs'
