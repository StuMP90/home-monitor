export namespace disk {
	
	export class UsageStat {
	    path: string;
	    fstype: string;
	    total: number;
	    free: number;
	    used: number;
	    usedPercent: number;
	    inodesTotal: number;
	    inodesUsed: number;
	    inodesFree: number;
	    inodesUsedPercent: number;
	
	    static createFrom(source: any = {}) {
	        return new UsageStat(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.fstype = source["fstype"];
	        this.total = source["total"];
	        this.free = source["free"];
	        this.used = source["used"];
	        this.usedPercent = source["usedPercent"];
	        this.inodesTotal = source["inodesTotal"];
	        this.inodesUsed = source["inodesUsed"];
	        this.inodesFree = source["inodesFree"];
	        this.inodesUsedPercent = source["inodesUsedPercent"];
	    }
	}

}

export namespace main {
	
	export class BlockConfig {
	    id: string;
	    type: string;
	    grid_x: number;
	    grid_y: number;
	    grid_w: number;
	    grid_h: number;
	    refresh_interval: number;
	    settings: Record<string, any>;
	
	    static createFrom(source: any = {}) {
	        return new BlockConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.type = source["type"];
	        this.grid_x = source["grid_x"];
	        this.grid_y = source["grid_y"];
	        this.grid_w = source["grid_w"];
	        this.grid_h = source["grid_h"];
	        this.refresh_interval = source["refresh_interval"];
	        this.settings = source["settings"];
	    }
	}
	export class CalEvent {
	    summary: string;
	    description: string;
	    // Go type: time
	    start: any;
	    // Go type: time
	    end: any;
	
	    static createFrom(source: any = {}) {
	        return new CalEvent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.start = this.convertValues(source["start"], null);
	        this.end = this.convertValues(source["end"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DudleyBinConfig {
	    uprn: string;
	
	    static createFrom(source: any = {}) {
	        return new DudleyBinConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.uprn = source["uprn"];
	    }
	}
	export class EcoFlowConfig {
	    user: string;
	    pass: string;
	    accesskey: string;
	    secretkey: string;
	    api_host: string;
	    mqtt_client_id: string;
	    scene: string;
	    serial: string;
	
	    static createFrom(source: any = {}) {
	        return new EcoFlowConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.user = source["user"];
	        this.pass = source["pass"];
	        this.accesskey = source["accesskey"];
	        this.secretkey = source["secretkey"];
	        this.api_host = source["api_host"];
	        this.mqtt_client_id = source["mqtt_client_id"];
	        this.scene = source["scene"];
	        this.serial = source["serial"];
	    }
	}
	export class HildebrandConfig {
	    user: string;
	    pass: string;
	    applicationId: string;
	    token: string;
	    tokenexp: number;
	    electricityCostResourceId: string;
	    electricityConsumptionResourceId: string;
	    gasCostResourceId: string;
	    gasConsumptionResourceId: string;
	
	    static createFrom(source: any = {}) {
	        return new HildebrandConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.user = source["user"];
	        this.pass = source["pass"];
	        this.applicationId = source["applicationId"];
	        this.token = source["token"];
	        this.tokenexp = source["tokenexp"];
	        this.electricityCostResourceId = source["electricityCostResourceId"];
	        this.electricityConsumptionResourceId = source["electricityConsumptionResourceId"];
	        this.gasCostResourceId = source["gasCostResourceId"];
	        this.gasConsumptionResourceId = source["gasConsumptionResourceId"];
	    }
	}
	export class Config {
	    ha_server: string;
	    ha_token: string;
	    hildebrand: HildebrandConfig;
	    ecoflow: EcoFlowConfig;
	    dudley_bin: DudleyBinConfig;
	    f1_api_url: string;
	    calendar_ical_url: string;
	    window_width: number;
	    window_height: number;
	    blocks: BlockConfig[];
	
	    static createFrom(source: any = {}) {
	        return new Config(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ha_server = source["ha_server"];
	        this.ha_token = source["ha_token"];
	        this.hildebrand = this.convertValues(source["hildebrand"], HildebrandConfig);
	        this.ecoflow = this.convertValues(source["ecoflow"], EcoFlowConfig);
	        this.dudley_bin = this.convertValues(source["dudley_bin"], DudleyBinConfig);
	        this.f1_api_url = source["f1_api_url"];
	        this.calendar_ical_url = source["calendar_ical_url"];
	        this.window_width = source["window_width"];
	        this.window_height = source["window_height"];
	        this.blocks = this.convertValues(source["blocks"], BlockConfig);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DudleyBinCollection {
	    // Go type: time
	    date: any;
	    type: string;
	    icon: string;
	
	    static createFrom(source: any = {}) {
	        return new DudleyBinCollection(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.date = this.convertValues(source["date"], null);
	        this.type = source["type"];
	        this.icon = source["icon"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class PowerPoint {
	    // Go type: time
	    time: any;
	    watts: number;
	
	    static createFrom(source: any = {}) {
	        return new PowerPoint(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.time = this.convertValues(source["time"], null);
	        this.watts = source["watts"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class GridData {
	    freq: number;
	    volts: number;
	    amps: number;
	
	    static createFrom(source: any = {}) {
	        return new GridData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.freq = source["freq"];
	        this.volts = source["volts"];
	        this.amps = source["amps"];
	    }
	}
	export class PVData {
	    watts: number;
	    volts: number;
	    amps: number;
	
	    static createFrom(source: any = {}) {
	        return new PVData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.watts = source["watts"];
	        this.volts = source["volts"];
	        this.amps = source["amps"];
	    }
	}
	export class EcoflowData {
	    watts: number;
	    temp: number;
	    pv1: PVData;
	    pv2: PVData;
	    grid: GridData;
	    history: PowerPoint[];
	    raw_data: Record<string, any>;
	
	    static createFrom(source: any = {}) {
	        return new EcoflowData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.watts = source["watts"];
	        this.temp = source["temp"];
	        this.pv1 = this.convertValues(source["pv1"], PVData);
	        this.pv2 = this.convertValues(source["pv2"], PVData);
	        this.grid = this.convertValues(source["grid"], GridData);
	        this.history = this.convertValues(source["history"], PowerPoint);
	        this.raw_data = source["raw_data"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class HAState {
	    entity_id: string;
	    state: string;
	    attributes: Record<string, any>;
	    last_updated: string;
	
	    static createFrom(source: any = {}) {
	        return new HAState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.entity_id = source["entity_id"];
	        this.state = source["state"];
	        this.attributes = source["attributes"];
	        this.last_updated = source["last_updated"];
	    }
	}
	
	
	
	export class SportsEvent {
	    strEvent: string;
	    strFilename: string;
	    dateEvent: string;
	    strTime: string;
	    strBanner: string;
	    strThumb: string;
	    strPoster: string;
	    strSquare: string;
	
	    static createFrom(source: any = {}) {
	        return new SportsEvent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.strEvent = source["strEvent"];
	        this.strFilename = source["strFilename"];
	        this.dateEvent = source["dateEvent"];
	        this.strTime = source["strTime"];
	        this.strBanner = source["strBanner"];
	        this.strThumb = source["strThumb"];
	        this.strPoster = source["strPoster"];
	        this.strSquare = source["strSquare"];
	    }
	}
	export class SysStats {
	    cpu_usage: number[];
	    mem_total: number;
	    mem_used: number;
	    mem_percent: number;
	    disk_root?: disk.UsageStat;
	    disk_swap?: mem.SwapMemoryStat;
	    net_download: number;
	    net_upload: number;
	    uptime: number;
	
	    static createFrom(source: any = {}) {
	        return new SysStats(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.cpu_usage = source["cpu_usage"];
	        this.mem_total = source["mem_total"];
	        this.mem_used = source["mem_used"];
	        this.mem_percent = source["mem_percent"];
	        this.disk_root = this.convertValues(source["disk_root"], disk.UsageStat);
	        this.disk_swap = this.convertValues(source["disk_swap"], mem.SwapMemoryStat);
	        this.net_download = source["net_download"];
	        this.net_upload = source["net_upload"];
	        this.uptime = source["uptime"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class WeatherData {
	    // Go type: struct { Timeseries []struct { Time string "json:\"time\""; Data struct { Instant struct { Details map[string]float64 "json:\"details\"" } "json:\"instant\""; Next1Hours struct { Summary struct { SymbolCode string "json:\"symbol_code\"" } "json:\"summary\"" } "json:\"next_1_hours\"" } "json:\"data\"" } "json:\"timeseries\"" }
	    properties: any;
	
	    static createFrom(source: any = {}) {
	        return new WeatherData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.properties = this.convertValues(source["properties"], Object);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace mem {
	
	export class SwapMemoryStat {
	    total: number;
	    used: number;
	    free: number;
	    usedPercent: number;
	    sin: number;
	    sout: number;
	    pgIn: number;
	    pgOut: number;
	    pgFault: number;
	    pgMajFault: number;
	
	    static createFrom(source: any = {}) {
	        return new SwapMemoryStat(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total = source["total"];
	        this.used = source["used"];
	        this.free = source["free"];
	        this.usedPercent = source["usedPercent"];
	        this.sin = source["sin"];
	        this.sout = source["sout"];
	        this.pgIn = source["pgIn"];
	        this.pgOut = source["pgOut"];
	        this.pgFault = source["pgFault"];
	        this.pgMajFault = source["pgMajFault"];
	    }
	}

}

