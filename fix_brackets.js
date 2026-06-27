const fs = require('fs');
const file = 'c:/Mediconnect/frontend/src/pages/dashboards/DonorDashboard.jsx';
let c = fs.readFileSync(file, 'utf8');

c = c.replace('        }\r\n    };\r\n        }\r\n    };\r\n\r\n    const renderDetailsModal', '        }\r\n    };\r\n\r\n    const renderDetailsModal');
c = c.replace('        }\n    };\r\n        }\r\n    };\r\n\r\n    const renderDetailsModal', '        }\r\n    };\r\n\r\n    const renderDetailsModal');
c = c.replace('        }\n    };\n        }\n    };\n\n    const renderDetailsModal', '        }\n    };\n\n    const renderDetailsModal');
c = c.replace('        }\r\n    };\r\n        }\n    };\n\n    const renderDetailsModal', '        }\n    };\n\n    const renderDetailsModal');

// Also check if KERALA_DISTRICTS_LIST needs to be replaced with KERALA_DISTRICTS
c = c.replace(/KERALA_DISTRICTS_LIST/g, 'KERALA_DISTRICTS');

fs.writeFileSync(file, c, 'utf8');
console.log('Fixed double switch closing and districts variable!');
