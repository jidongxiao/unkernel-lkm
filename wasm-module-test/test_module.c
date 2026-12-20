typedef unsigned int uint32_t;

/* Provided by the running kernel Wasm instance. */
extern uint32_t kw_abi_version(void);

/* Entry point provided by this test module. */
uint32_t module_entry(void)
{
    return kw_abi_version();
}
