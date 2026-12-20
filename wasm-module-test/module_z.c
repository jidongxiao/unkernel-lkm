typedef unsigned int uint32_t;

extern uint32_t shared_function(uint32_t value);

uint32_t module_z_entry(void)
{
    return shared_function(5);
}
